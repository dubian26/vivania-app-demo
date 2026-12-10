import type { UnitType } from "@/models/unit-model"

// F2-09: roll frozen when convening (D-025).
export interface RollOwnerModel {
  userId: string
  fullName: string
  email: string
}

export interface RollUnitModel {
  id: string
  assemblyId: string
  unitId: string
  type: UnitType
  tower: string
  number: string
  coefficient: number
  owners: RollOwnerModel[]
}

export interface RollModel {
  assemblyId: string
  // Null while the assembly is a draft.
  frozenAt: string | null
  totalCoefficient: number
  totalUnits: number
  unitsWithoutOwner: number
  units: RollUnitModel[]
}

// F2-06: proof of the notice e-mail sent to each owner.
export type NoticeStatus = "SENT" | "FAILED"

export const NOTICE_STATUS_LABELS: Record<NoticeStatus, string> = {
  SENT: "Enviada",
  FAILED: "Falló",
}

export interface NoticeModel {
  id: string
  assemblyId: string
  userId: string
  fullName: string
  email: string
  status: NoticeStatus
  messageId: string | null
  error: string | null
  attempts: number
  sentAt: string
}

export interface NoticesModel {
  assemblyId: string
  sent: number
  failed: number
  notices: NoticeModel[]
}
