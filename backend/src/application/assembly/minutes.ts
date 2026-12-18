import type {
  MajorityType,
} from '@/domain/assembly/agenda-item'
import type { AssemblyType } from '@/domain/assembly/assembly'
import type { CheckInMethod } from '@/domain/assembly/desk'
import type {
  MinutesApproval,
  SignerRole,
} from '@/domain/assembly/minutes-review'
import { SECOND_CALL_MIN_OWNERS } from '@/domain/assembly/second-call'
import type { VotingBasis } from '@/domain/condominium/condominium'

/**
 * F4-01/F4-07 (D-040): everything the minutes (acta) say, read once from
 * the assembly. Mirrored in frontend/mock-server/minutes.ts: keep both
 * the data, the helpers and the layout in sync.
 */
export interface MinutesData {
  condominium: {
    name: string
    taxId: string
    address: string
    city: string
  }
  assembly: {
    type: AssemblyType
    location: string
    scheduledAt: Date
    convenedAt: Date | null
    startedAt: Date | null
    finishedAt: Date | null
    /** F4-05: this is a second call of the meeting on that date. */
    firstCallAt: Date | null
    /** F4-05: the second call convened after this meeting. */
    secondCallAt: Date | null
  }
  rules: {
    quorumPercent: number
    qualifiedMajorityPercent: number
    votingBasis: VotingBasis
  }
  roll: { units: number; coefficient: number; owners: number }
  notices: { sent: number; failed: number }
  attendees: MinutesAttendee[]
  moves: MinutesMove[]
  agenda: MinutesItem[]
  verifications: MinutesVerification[]
  /** Suspensions and resumptions, oldest first. */
  pauses: { kind: 'SUSPENDED' | 'RESUMED'; at: Date; byName: string }[]
  /** F4-02: president, secretary and commission (D-041). */
  signers: { role: SignerRole; fullName: string; approvedAt: Date | null }[]
  /** F4-02: general observations of the secretary. */
  observations: string | null
  /** Set once approved: no longer a draft. */
  approval: { at: Date; via: MinutesApproval } | null
  /** F4-04: the audit trail seals the minutes. */
  seal: { entries: number; lastHash: string | null; intact: boolean }
  generatedAt: Date
}

export interface MinutesAttendee {
  id: string
  fullName: string
  document: string | null
  method: CheckInMethod
  registeredAt: Date
  /** Owners present in person or through a proxy (art. 41). */
  owners: number
  units: { label: string; coefficient: number; grantorName: string | null }[]
}

export interface MinutesMove {
  attendeeId: string
  attendeeName: string
  kind: 'LEFT' | 'RETURNED'
  at: Date
  selfService: boolean
}

export interface MinutesVoting {
  question: string
  majority: MajorityType
  options: string[]
  basis: VotingBasis
  planned: boolean
  /** F5-02 (D-044): only totals exist; nobody knows who voted what. */
  secret: boolean
  /** F5-03 (D-044): number of the proposal it decided. */
  proposalNumber: number | null
  openedAt: Date
  closedAt: Date | null
  voters: number
  yes: number
  no: number
  abstain: number
  optionWeights: number[]
  winner: number | null
  base: number
  required: number
  requiredPercent: number
  approved: boolean
  noQuorum: boolean
}

export interface MinutesItem {
  position: number
  title: string
  description: string | null
  /** F4-02: what the secretary wrote about the item. */
  summary: string | null
  status: 'PENDING' | 'IN_PROGRESS' | 'FINISHED'
  startedAt: Date | null
  finishedAt: Date | null
  votings: MinutesVoting[]
  /** F5-03 (D-044): proposals raised while it was treated. */
  proposals: MinutesProposal[]
}

export interface MinutesProposal {
  number: number
  title: string
  description: string | null
  proposerName: string
  withdrawn: boolean
}

export interface MinutesVerification {
  number: number
  openedAt: Date
  closedAt: Date | null
  confirmed: number
  absent: number
  presentPercent: number
  reached: boolean
}

const round4 = (value: number) => Math.round(value * 1e4) / 1e4

export const attendeeCoefficient = (attendee: MinutesAttendee) =>
  attendee.units.reduce((total, unit) => total + unit.coefficient, 0)

/**
 * Who was in the room when the assembly started: registered before it
 * and not out by then (F3-05). Absences only begin at a later presence
 * check, so they do not count here.
 */
export function quorumAtStart(data: MinutesData) {
  const startedAt = data.assembly.startedAt
  if (!startedAt) return null
  const present = data.attendees.filter((attendee) => {
    if (attendee.registeredAt > startedAt) return false
    const before = data.moves.filter(
      (move) => move.attendeeId === attendee.id && move.at <= startedAt,
    )
    const last = before.at(-1)
    return !last || last.kind === 'RETURNED'
  })
  const coefficient = present.reduce(
    (total, attendee) => total + attendeeCoefficient(attendee),
    0,
  )
  const total = data.roll.coefficient || 100
  const percent = round4((coefficient / total) * 100)
  const owners = present.reduce((sum, attendee) => sum + attendee.owners, 0)
  // F4-05 (D-043): a second call decides with a plural number of owners.
  const reached = data.assembly.firstCallAt
    ? owners >= SECOND_CALL_MIN_OWNERS
    : percent > data.rules.quorumPercent
  return {
    attendees: present.length,
    owners,
    coefficient: round4(coefficient),
    percent,
    reached,
  }
}

/** F4-07 (art. 42): whether the quorum held through the session. */
export function quorumContinuity(data: MinutesData): string {
  const closed = data.verifications.filter((v) => v.closedAt !== null)
  if (closed.length === 0) {
    return (
      'No se hicieron verificaciones de presencia después del inicio; ' +
      'el quórum de constitución es el registrado en la mesa.'
    )
  }
  const lost = closed.find((v) => !v.reached)
  if (!lost) {
    const count =
      closed.length === 1
        ? 'la verificación'
        : `las ${closed.length} verificaciones`
    return `El quórum se mantuvo en ${count} de presencia de la sesión.`
  }
  return (
    `El quórum no se alcanzó en la verificación ${lost.number}; las ` +
    'votaciones cerradas sin quórum quedaron sin efecto.'
  )
}

/** What a closed voting decided, in a few words. */
export function votingOutcome(voting: MinutesVoting): string {
  if (!voting.closedAt) return 'Sin cerrar'
  if (voting.noQuorum) return 'Sin quórum: sin efecto'
  if (voting.options.length > 0) {
    if (voting.winner === null) return 'Sin decisión'
    return `Gana «${voting.options[voting.winner]}»`
  }
  return voting.approved ? 'Aprobada' : 'No aprobada'
}

/** Draws the minutes; pdfkit in infrastructure/pdf (D-040). */
export abstract class MinutesRenderer {
  abstract render(data: MinutesData): Promise<Buffer>
}
