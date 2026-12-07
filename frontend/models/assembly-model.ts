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
  createdAt: string
  updatedAt: string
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
