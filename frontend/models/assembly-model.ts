export const ASSEMBLY_TYPES = ["ORDINARY", "EXTRAORDINARY"] as const

export type AssemblyType = (typeof ASSEMBLY_TYPES)[number]

export const ASSEMBLY_TYPE_LABELS: Record<AssemblyType, string> = {
  ORDINARY: "Ordinaria",
  EXTRAORDINARY: "Extraordinaria",
}

// Only in-person assemblies in the MVP (D-003).
export type AssemblyModality = "IN_PERSON"

export const ASSEMBLY_MODALITY_LABELS: Record<AssemblyModality, string> = {
  IN_PERSON: "Presencial",
}

// F2-02 life cycle (D-022). Phase 2 uses DRAFT and CONVENED; the rest are
// driven on the day of the assembly (Phase 3).
export const ASSEMBLY_STATUSES = [
  "DRAFT",
  "CONVENED",
  "REGISTRATION",
  "IN_PROGRESS",
  "SUSPENDED",
  "FINISHED",
] as const

export type AssemblyStatus = (typeof ASSEMBLY_STATUSES)[number]

export const ASSEMBLY_STATUS_LABELS: Record<AssemblyStatus, string> = {
  DRAFT: "Borrador",
  CONVENED: "Convocada",
  REGISTRATION: "En registro",
  IN_PROGRESS: "En curso",
  SUSPENDED: "Suspendida",
  FINISHED: "Finalizada",
}

export interface AssemblyModel {
  id: string
  condominiumId: string
  type: AssemblyType
  modality: AssemblyModality
  // ISO instant; shown in Colombia time (UTC-5).
  scheduledAt: string
  location: string
  status: AssemblyStatus
  convenedAt: string | null
  // F3-08: first start, end and when the agenda was fixed (D-024).
  startedAt: string | null
  finishedAt: string | null
  agendaLockedAt: string | null
  // F4-05 (D-043): the meeting without quorum this second call replaces.
  // Optional: older demo data has no such field.
  secondCallOf?: string | null
  // Detail only: the second call convened after this meeting.
  secondCall?: { id: string; scheduledAt: string } | null
  createdAt: string
  updatedAt: string
}

// F3-08 (D-029): statuses the moderator moves the assembly to.
export type ConductStatus = Exclude<AssemblyStatus, "DRAFT" | "CONVENED">

// F3-08: log of the day of the assembly.
export type AssemblyEventType =
  | "REGISTRATION_OPENED"
  | "STARTED"
  | "SUSPENDED"
  | "RESUMED"
  | "FINISHED"
  | "ITEM_STARTED"
  | "ITEM_FINISHED"
  | "VOTING_OPENED"
  | "VOTING_CLOSED"
  // F5-03 (D-044): proposals raised during the session.
  | "PROPOSAL_ADDED"
  | "PROPOSAL_WITHDRAWN"

export const ASSEMBLY_EVENT_LABELS: Record<AssemblyEventType, string> = {
  REGISTRATION_OPENED: "Abrió el registro de asistencia",
  STARTED: "Inició la asamblea",
  SUSPENDED: "Suspendió la asamblea",
  RESUMED: "Reanudó la asamblea",
  FINISHED: "Finalizó la asamblea",
  ITEM_STARTED: "Inició el punto",
  ITEM_FINISHED: "Terminó el punto",
  VOTING_OPENED: "Abrió la votación del punto",
  VOTING_CLOSED: "Cerró la votación del punto",
  PROPOSAL_ADDED: "Registró una proposición en el punto",
  PROPOSAL_WITHDRAWN: "Retiró una proposición del punto",
}

export interface AssemblyEventModel {
  id: string
  type: AssemblyEventType
  itemId: string | null
  itemTitle: string | null
  userId: string
  userName: string
  at: string
}

// Date (YYYY-MM-DD) and time (HH:mm) are read in Colombia time.
export interface AssemblyCreateModel {
  type: AssemblyType
  date: string
  time: string
  location: string
}

export interface AssemblyUpdateModel extends AssemblyCreateModel {
  id: string
}

export interface AssemblySearchModel {
  skip: number
  take: number
  status?: AssemblyStatus
}
