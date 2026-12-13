// F2-04: majority a voted item needs (D-024).
export const MAJORITY_TYPES = ["SIMPLE", "QUALIFIED"] as const

export type MajorityType = (typeof MAJORITY_TYPES)[number]

export const MAJORITY_LABELS: Record<MajorityType, string> = {
  SIMPLE: "Mayoría simple",
  QUALIFIED: "Mayoría calificada",
}

// Fixed in the MVP; every vote offers these three answers.
export type VoteOption = "YES" | "NO" | "ABSTAIN"

export const VOTE_OPTION_LABELS: Record<VoteOption, string> = {
  YES: "Sí",
  NO: "No",
  ABSTAIN: "Abstención",
}

export interface AgendaVote {
  question: string
  majority: MajorityType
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
  options: VoteOption[]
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
