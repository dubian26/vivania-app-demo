// F2-04: majority a voted item needs (D-024).
export const MAJORITY_TYPES = ["SIMPLE", "QUALIFIED"] as const

export type MajorityType = (typeof MAJORITY_TYPES)[number]

export const MAJORITY_LABELS: Record<MajorityType, string> = {
  SIMPLE: "Mayoría simple",
  QUALIFIED: "Mayoría calificada",
}

// Answers of a Sí/No question; a multiple-choice one (D-034) has its own.
export type VoteOption = "YES" | "NO" | "ABSTAIN"

export const VOTE_OPTION_LABELS: Record<VoteOption, string> = {
  YES: "Sí",
  NO: "No",
  ABSTAIN: "Abstención",
}

// D-034: multiple choice, single answer, 2 to 10 answers.
export const MIN_VOTE_ANSWERS = 2
export const MAX_VOTE_ANSWERS = 10

export interface AgendaVote {
  question: string
  majority: MajorityType
  // Answers of a multiple-choice question; empty = Sí/No/Abstención.
  options?: string[]
  // F5-02 (D-044): only who voted is kept, not what.
  secret?: boolean
}

// F3-08: progress of an item on the day of the assembly (D-029).
export type AgendaItemStatus = "PENDING" | "IN_PROGRESS" | "FINISHED"

export const AGENDA_ITEM_STATUS_LABELS: Record<AgendaItemStatus, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En curso",
  FINISHED: "Terminado",
}

export interface AgendaItemModel {
  id: string
  position: number
  title: string
  description: string | null
  vote: AgendaVote | null
  // Codes a ballot may carry ("OPTION" for multiple choice).
  options: string[]
  status: AgendaItemStatus
  startedAt: string | null
  finishedAt: string | null
}

export interface AgendaModel {
  assemblyId: string
  // False once the first item finished (D-024) or the assembly ended.
  editable: boolean
  // From the rules (reglamento); applied when voting.
  qualifiedMajorityPercent: number
  items: AgendaItemModel[]
}

export interface AgendaItemSaveModel {
  title: string
  description: string | null
  vote: AgendaVote | null
}

export const majorityLabel = (
  majority: MajorityType,
  qualifiedPercent: number
) =>
  majority === "QUALIFIED"
    ? `${MAJORITY_LABELS.QUALIFIED} (${qualifiedPercent}%)`
    : MAJORITY_LABELS.SIMPLE
