import type { AssemblyEventType } from "./assembly-model"

// F4-04 (D-039): what the audit trail of an assembly records.
export type AuditKind =
  | AssemblyEventType
  | "CHECK_IN"
  | "DEVICE_BOUND"
  | "DEVICE_RELEASED"
  | "LEFT"
  | "RETURNED"
  | "VERIFICATION_OPENED"
  | "PRESENCE_CONFIRMED"
  | "VERIFICATION_CLOSED"
  | "BALLOT"
  // F4-02/F4-03 (D-041): the minutes.
  | "MINUTES_SUBMITTED"
  | "MINUTES_SIGNER_APPROVED"
  | "MINUTES_APPROVED"

export type AuditValue =
  | string
  | number
  | boolean
  | null
  | AuditValue[]
  | { [key: string]: AuditValue }
export type AuditDetail = { [key: string]: AuditValue }

export interface AuditEntryModel {
  seq: number
  kind: AuditKind
  at: string
  actorName: string
  attendeeName: string | null
  // First characters of the hash of the phone that used the pass.
  device: string | null
  userAgent: string | null
  detail: AuditDetail
  hash: string
}

export interface AssemblyAuditModel {
  // Every hash matches the chain: nothing was changed or removed.
  intact: boolean
  brokenAt: number | null
  lastHash: string | null
  entries: AuditEntryModel[]
}

export const AUDIT_KIND_LABELS: Record<AuditKind, string> = {
  REGISTRATION_OPENED: "Abrió el registro",
  STARTED: "Inició la asamblea",
  SUSPENDED: "Suspendió la asamblea",
  RESUMED: "Reanudó la asamblea",
  FINISHED: "Finalizó la asamblea",
  ITEM_STARTED: "Inició el punto",
  ITEM_FINISHED: "Terminó el punto",
  VOTING_OPENED: "Abrió la votación",
  VOTING_CLOSED: "Cerró la votación",
  PROPOSAL_ADDED: "Registró una proposición",
  PROPOSAL_WITHDRAWN: "Retiró una proposición",
  CHECK_IN: "Registro en mesa",
  DEVICE_BOUND: "Celular vinculado",
  DEVICE_RELEASED: "Celular liberado",
  LEFT: "Salida",
  RETURNED: "Regreso",
  VERIFICATION_OPENED: "Abrió la verificación",
  PRESENCE_CONFIRMED: "Confirmó presencia",
  VERIFICATION_CLOSED: "Cerró la verificación",
  BALLOT: "Votó",
  MINUTES_SUBMITTED: "Envió el acta a revisión",
  MINUTES_SIGNER_APPROVED: "Aprobó el acta",
  MINUTES_APPROVED: "Acta aprobada",
}

// Groups for the filter of the audit screen.
export type AuditGroup = "ALL" | "DESK" | "PRESENCE" | "VOTES" | "ASSEMBLY"

export const AUDIT_GROUP_LABELS: Record<AuditGroup, string> = {
  ALL: "Todo",
  DESK: "Mesa",
  PRESENCE: "Verificaciones",
  VOTES: "Votos",
  ASSEMBLY: "Asamblea",
}

export const AUDIT_GROUP_OF: Record<AuditKind, Exclude<AuditGroup, "ALL">> = {
  REGISTRATION_OPENED: "ASSEMBLY",
  STARTED: "ASSEMBLY",
  SUSPENDED: "ASSEMBLY",
  RESUMED: "ASSEMBLY",
  FINISHED: "ASSEMBLY",
  ITEM_STARTED: "ASSEMBLY",
  ITEM_FINISHED: "ASSEMBLY",
  VOTING_OPENED: "VOTES",
  VOTING_CLOSED: "VOTES",
  PROPOSAL_ADDED: "ASSEMBLY",
  PROPOSAL_WITHDRAWN: "ASSEMBLY",
  CHECK_IN: "DESK",
  DEVICE_BOUND: "DESK",
  DEVICE_RELEASED: "DESK",
  LEFT: "DESK",
  RETURNED: "DESK",
  VERIFICATION_OPENED: "PRESENCE",
  PRESENCE_CONFIRMED: "PRESENCE",
  VERIFICATION_CLOSED: "PRESENCE",
  BALLOT: "VOTES",
  MINUTES_SUBMITTED: "ASSEMBLY",
  MINUTES_SIGNER_APPROVED: "ASSEMBLY",
  MINUTES_APPROVED: "ASSEMBLY",
}
