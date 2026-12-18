import type { VotingBasis } from '@/domain/condominium/condominium'
import type { MajorityType, VoteOption } from './agenda-item'

/** What a ballot holds: Sí/No/Abstención, or an answer (`option`). */
export type BallotChoice = VoteOption | 'OPTION'
import { isPresent, type Attendee } from './desk'

/** F3-09 (D-033): the tally stored when a voting closes. */
export interface VotingResult {
  /** Sí/No questions; 0 in multiple choice. */
  yes: number
  no: number
  abstain: number
  /** Multiple choice (D-034): weight of each answer, in order. */
  options: number[]
  /** Answer that reached the majority, or null. */
  winner: number | null
  /** D-035: closed without quorum, so the result has no effect. */
  noQuorum: boolean
  /** Present weight (simple) or whole roll (qualified). */
  base: number
  /** Weight of «Sí» (or of an answer) needed to approve. */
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
  /** D-034: answers of a multiple-choice question; [] = Sí/No. */
  options: string[]
  /** F5-02 (D-044): the ballots keep who voted, never what. */
  secret: boolean
  /** F5-03 (D-044): the proposal of the session put to this vote. */
  proposalId: string | null
  basis: VotingBasis
  openedBy: string
  openedByName: string
  openedAt: Date
  closedAt: Date | null
  closedByName: string | null
  result: VotingResult | null
}

/** What was voted and what it weighs. */
export interface CastVote {
  choice: BallotChoice
  /** Index of the answer when choice is OPTION. */
  option: number | null
  coefficient: number
  units: number
}

/**
 * Who voted. In a secret voting (F5-02, D-044) the answer is not here
 * (`choice` null): it goes apart as a `SecretVote`, with no person and
 * no time, so nobody can tell who voted what.
 */
export interface Ballot extends Omit<CastVote, 'choice'> {
  id: string
  votingId: string
  attendeeId: string
  choice: BallotChoice | null
  at: Date
}

export interface SecretVote extends CastVote {
  id: string
  votingId: string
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

const ballotWeight = (basis: VotingBasis, vote: CastVote) =>
  basis === 'UNIT' ? vote.units : vote.coefficient

export interface TallyInput {
  majority: MajorityType
  /** Answers of a multiple-choice question; [] = Sí/No. */
  options?: string[]
  basis: VotingBasis
  /** Who voted (their answers too, unless `votes` is given). */
  ballots: Ballot[]
  /** F5-02: the answers of a secret voting, apart from the ballots. */
  votes?: CastVote[]
  /** Attendees when the voting closes. */
  attendees: Attendee[]
  /** Weight of the whole frozen roll. */
  rollWeight: number
  qualifiedPercent: number
  /** Quorum when it closes (D-035); without it there is no decision. */
  quorumReached: boolean
}

/**
 * D-033 (art. 45 and 46). Simple: «Sí» above half of the weight present
 * and confirmed (those present when it closes, plus whoever voted and
 * left after). Qualified: «Sí» of at least the qualified % of the whole
 * roll. Abstentions count as present and do not add to «Sí».
 *
 * D-034: in multiple choice the answer with most weight wins only if it
 * reaches that same majority (and is not tied); otherwise there is no
 * decision. D-035: closed without quorum, nothing is approved.
 */
export function tally(input: TallyInput): VotingResult {
  const votes: CastVote[] =
    input.votes ??
    input.ballots.flatMap((ballot) =>
      ballot.choice ? [{ ...ballot, choice: ballot.choice }] : [],
    )
  const weight = (list: CastVote[]) =>
    round6(
      list.reduce((total, b) => total + ballotWeight(input.basis, b), 0),
    )
  const sum = (choice: BallotChoice) =>
    weight(votes.filter((vote) => vote.choice === choice))
  const answers = input.options ?? []
  const options = answers.map((_, index) =>
    weight(
      votes.filter(
        (ballot) => ballot.choice === 'OPTION' && ballot.option === index,
      ),
    ),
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
  const qualified = input.majority === 'QUALIFIED'
  const base = qualified ? input.rollWeight : present
  const required = qualified
    ? round6((input.rollWeight * input.qualifiedPercent) / 100)
    : round6(present / 2)
  const reaches = (value: number) =>
    qualified ? value > 0 && value >= required : value > required

  let top = yes
  let winner: number | null = null
  if (answers.length > 0) {
    top = Math.max(0, ...options)
    const leaders = options.filter((value) => value === top).length
    const index = options.indexOf(top)
    winner = leaders === 1 && reaches(top) ? index : null
  }
  const approved =
    input.quorumReached &&
    (answers.length > 0 ? winner !== null : reaches(top))
  return {
    yes,
    no,
    abstain,
    options,
    winner: input.quorumReached ? winner : null,
    noQuorum: !input.quorumReached,
    base,
    required,
    requiredPercent: qualified ? input.qualifiedPercent : 50,
    voters: voted.size,
    approved,
  }
}

/** D-034: whether the answer fits the question. */
export const validChoice = (
  voting: Pick<Voting, 'options'>,
  choice: BallotChoice,
  option: number | null,
) => {
  if (choice === 'ABSTAIN') return option === null
  if (voting.options.length === 0) return choice !== 'OPTION' && option === null
  return (
    choice === 'OPTION' &&
    option !== null &&
    Number.isInteger(option) &&
    option >= 0 &&
    option < voting.options.length
  )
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
