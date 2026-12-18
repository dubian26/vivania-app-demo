// F3-06/F3-07/F3-13/F3-14 (D-032): the pass on a phone and the presence
// checks of an assembly.

import {
  VOTE_OPTION_LABELS,
  type MajorityType,
  type VoteOption,
} from "./agenda-model"
import type { AssemblyStatus, AssemblyType } from "./assembly-model"
import type { VotingBasis } from "./condominium-model"

export type PassState = "NOT_REGISTERED" | "PRESENT" | "ABSENT" | "LEFT"
// Whether the pass is bound to this device, to another one or to none.
export type PassDevice = "THIS" | "OTHER" | "NONE"

export const PASS_STATE_LABELS: Record<PassState, string> = {
  NOT_REGISTERED: "Sin registrar",
  PRESENT: "Presente",
  ABSENT: "Ausente",
  LEFT: "Se retiró",
}

export interface PassModel {
  assemblyId: string
  type: AssemblyType
  scheduledAt: string
  location: string
  status: AssemblyStatus
  fullName: string | null
  state: PassState
  device: PassDevice
  verification: {
    id: string
    number: number
    closesAt: string
    confirmed: boolean
  } | null
  canLeave: boolean
  // F3-09 (D-033): the open voting, what this person voted or why not.
  voting: PassVotingModel | null
}

export type CannotVote =
  | "ALREADY_VOTED"
  | "NOT_PRESENT"
  | "CONFIRM_FIRST"
  | "OTHER_DEVICE"

export const CANNOT_VOTE_TEXT: Record<CannotVote, string> = {
  ALREADY_VOTED: "Ya votaste en este punto.",
  NOT_PRESENT:
    "No estás presente en la asamblea: pasa por la mesa de registro para " +
    "votar.",
  CONFIRM_FIRST:
    "Primero confirma tu presencia escaneando el QR que se proyecta en la " +
    "sala.",
  OTHER_DEVICE: "Tu pase está activo en otro celular: vota desde ese.",
}

// What a ballot holds: Sí/No/Abstención, or an answer of a
// multiple-choice question (D-034), by its index in `options`.
export type BallotChoice = VoteOption | "OPTION"

export interface PassVotingModel {
  id: string
  itemPosition: number
  itemTitle: string
  question: string
  majority: MajorityType
  // D-034: answers of a multiple-choice question; [] = Sí/No.
  options: string[]
  // F5-02 (D-044): once voted, choice stays null (nobody knows it).
  secret: boolean
  choice: BallotChoice | null
  option: number | null
  cannotVote: CannotVote | null
}

// One answer of a ballot, as sent and shown.
export interface VoteAnswer {
  choice: BallotChoice
  option: number | null
}

// Text of an answer: Sí/No/Abstención or the answer written (D-034).
export const answerLabel = (
  options: string[],
  { choice, option }: VoteAnswer
) =>
  choice === "OPTION"
    ? (options[option ?? -1] ?? "")
    : VOTE_OPTION_LABELS[choice]

export interface PassInputModel {
  token: string
  deviceKey: string
  code?: string
  votingId?: string
  choice?: BallotChoice
  option?: number
}

// F3-09 (D-033): tally stored when a voting closes. Weights are
// coefficient points or units, as the rules say (basis).
export interface VotingResultModel {
  yes: number
  no: number
  abstain: number
  // D-034: weight of each answer, and the one that reached the majority.
  options: number[]
  winner: number | null
  // D-035: closed without quorum, so it has no effect.
  noQuorum: boolean
  base: number
  required: number
  requiredPercent: number
  voters: number
  approved: boolean
}

// A question the moderator writes during the session (D-033).
export interface VotingQuestionModel {
  question: string
  majority: MajorityType
  // D-034: 2 to 10 answers for multiple choice; empty = Sí/No.
  options?: string[]
  // F5-02 (D-044): secret instead of nominal.
  secret?: boolean
  // F5-03 (D-044): the proposal it decides.
  proposalId?: string
}

// What screens see of a voting: totals only, never who voted what.
export interface VotingModel {
  id: string
  itemId: string
  itemPosition: number
  itemTitle: string
  // The question prepared in the agenda, or one written live.
  planned: boolean
  question: string
  majority: MajorityType
  options: string[]
  // F5-02 (D-044): nobody can see who voted what.
  secret: boolean
  // F5-03 (D-044): the proposal it decides.
  proposalId: string | null
  basis: VotingBasis
  openedByName: string
  openedAt: string
  closedAt: string | null
  voters: number
  result: VotingResultModel | null
}

export interface VerificationResultModel {
  presentCoefficient: number
  presentPercent: number
  requiredPercent: number
  reached: boolean
  confirmed: number
  absent: number
}

export interface VerificationModel {
  id: string
  number: number
  openedByName: string
  openedAt: string
  closesAt: string
  closedAt: string | null
  confirmed: number
  result: VerificationResultModel | null
}

export interface VerificationsModel {
  current: VerificationModel | null
  // Closed ones, newest first (F3-14).
  history: VerificationModel[]
}

export interface VerificationCodeModel {
  verificationId: string
  number: number
  code: string
  slotEndsAt: string
  closesAt: string
  confirmed: number
}

// What the room QR carries: a link that also works with the phone camera.
export const verifyUrl = (origin: string, assemblyId: string, code: string) =>
  `${origin}/verificar/${assemblyId}?c=${encodeURIComponent(code)}`

// The code inside a scanned room QR, or null if it is another QR.
export function codeFromRoomQr(text: string, assemblyId: string) {
  try {
    const url = new URL(text.trim())
    if (!url.pathname.endsWith(`/verificar/${assemblyId}`)) return null
    return url.searchParams.get("c")
  } catch {
    return null
  }
}
