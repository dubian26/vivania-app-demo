import type { VotingBasis } from '@/domain/condominium/condominium'
import type { MajorityType, VoteOption } from './agenda-item'
import { isPresent, type Attendee } from './desk'

/** F3-09 (D-033): the tally stored when a voting closes. */
export interface VotingResult {
  yes: number
  no: number
  abstain: number
  /** Present weight (simple) or whole roll (qualified). */
  base: number
  /** Weight of «Sí» needed to approve. */
  required: number
  /** 50 (simple, strictly above) or the qualified % of the rules. */
  requiredPercent: number
  voters: number
  approved: boolean
}

/**
 * F3-09/F3-10 (D-033): one vote within an agenda item. An item may have
 * several, one after the other.
 */
export interface Voting {
  id: string
  assemblyId: string
  itemId: string
  /** The question prepared in the agenda, or one written live. */
  planned: boolean
  verificationId: string | null
  question: string
  majority: MajorityType
  basis: VotingBasis
  openedBy: string
  openedByName: string
  openedAt: Date
  closedAt: Date | null
  closedByName: string | null
  result: VotingResult | null
}

export interface Ballot {
  id: string
  votingId: string
  attendeeId: string
  choice: VoteOption
  coefficient: number
  units: number
  at: Date
}

const round6 = (value: number) => Math.round(value * 1e6) / 1e6

/** What one person's vote weighs: all their units, own and by proxy. */
export const weightOf = (
  basis: VotingBasis,
  units: { coefficient: number }[],
) =>
  basis === 'UNIT'
    ? units.length
    : round6(units.reduce((sum, unit) => sum + unit.coefficient, 0))

const ballotWeight = (basis: VotingBasis, ballot: Ballot) =>
  basis === 'UNIT' ? ballot.units : ballot.coefficient

export interface TallyInput {
  majority: MajorityType
  basis: VotingBasis
  ballots: Ballot[]
  /** Attendees when the voting closes. */
  attendees: Attendee[]
  /** Weight of the whole frozen roll. */
  rollWeight: number
  qualifiedPercent: number
}

/**
 * D-033 (art. 45 and 46). Simple: «Sí» above half of the weight present
 * and confirmed (those present when it closes, plus whoever voted and
 * left after). Qualified: «Sí» of at least the qualified % of the whole
 * roll. Abstentions count as present and do not add to «Sí».
 */
export function tally(input: TallyInput): VotingResult {
  const sum = (choice: VoteOption) =>
    round6(
      input.ballots
        .filter((ballot) => ballot.choice === choice)
        .reduce((total, b) => total + ballotWeight(input.basis, b), 0),
    )
  const yes = sum('YES')
  const no = sum('NO')
  const abstain = sum('ABSTAIN')
  const voted = new Set(input.ballots.map((ballot) => ballot.attendeeId))
  const counted = input.attendees.filter(
    (attendee) => isPresent(attendee) || voted.has(attendee.id),
  )
  const present = round6(
    counted.reduce(
      (total, attendee) =>
        total + weightOf(input.basis, attendee.units),
      0,
    ),
  )
  if (input.majority === 'QUALIFIED') {
    const required = round6(
      (input.rollWeight * input.qualifiedPercent) / 100,
    )
    return {
      yes,
      no,
      abstain,
      base: input.rollWeight,
      required,
      requiredPercent: input.qualifiedPercent,
      voters: voted.size,
      approved: yes > 0 && yes >= required,
    }
  }
  const required = round6(present / 2)
  return {
    yes,
    no,
    abstain,
    base: present,
    required,
    requiredPercent: 50,
    voters: voted.size,
    approved: yes > required,
  }
}

/** Why a person may not vote now, or null when they may. */
export type CannotVote =
  | 'ALREADY_VOTED'
  | 'NOT_PRESENT'
  | 'CONFIRM_FIRST'
  | 'OTHER_DEVICE'

/**
 * D-005/D-033: present (not out, not absent) and, while the presence
 * check of the voting is open, confirmed in it or registered after it
 * opened. Once it closes, whoever did not confirm is already absent.
 */
export function cannotVote(input: {
  attendee: Attendee
  deviceIsThis: boolean
  voted: boolean
  checkOpenedAt: Date | null
  confirmedCheck: boolean
}): CannotVote | null {
  if (input.voted) return 'ALREADY_VOTED'
  if (!input.deviceIsThis) return 'OTHER_DEVICE'
  if (!isPresent(input.attendee)) return 'NOT_PRESENT'
  if (
    input.checkOpenedAt &&
    !input.confirmedCheck &&
    input.attendee.registeredAt < input.checkOpenedAt
  ) {
    return 'CONFIRM_FIRST'
  }
  return null
}
