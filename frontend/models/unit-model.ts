import type { CondominiumRulesModel } from "@/models/condominium-model"

export const UNIT_TYPES = [
  "APARTMENT",
  "HOUSE",
  "COMMERCIAL",
  "OFFICE",
  "PARKING",
  "STORAGE",
  "OTHER",
] as const

export type UnitType = (typeof UNIT_TYPES)[number]

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  APARTMENT: "Apartamento",
  HOUSE: "Casa",
  COMMERCIAL: "Local comercial",
  OFFICE: "Oficina",
  PARKING: "Parqueadero",
  STORAGE: "Depósito",
  OTHER: "Otro",
}

export const RESIDENT_RELATIONS = ["OWNER", "TENANT", "RESIDENT"] as const

export type ResidentRelation = (typeof RESIDENT_RELATIONS)[number]

export const RESIDENT_RELATION_LABELS: Record<ResidentRelation, string> = {
  OWNER: "Propietario",
  TENANT: "Arrendatario",
  RESIDENT: "Residente",
}

export interface UnitResidentSummaryModel {
  id: string
  userId: string
  fullName: string
  relation: ResidentRelation
}

export interface UnitModel {
  id: string
  condominiumId: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  // Percentage of the whole property (0-100, up to 6 decimals).
  coefficient: number
  active: boolean
  createdAt: string
  updatedAt: string
  residents: UnitResidentSummaryModel[]
}

export interface UnitSummaryModel {
  totalUnits: number
  activeUnits: number
  totalCoefficient: number
  totalArea: number
  // Active units with coefficient 0 (pending the recalculation).
  pendingUnits: number
  byType: { type: UnitType; count: number; coefficient: number }[]
}

export interface UnitCreateModel {
  type: UnitType
  tower?: string
  number: string
  area?: number | null
  coefficient: number
}

export interface UnitUpdateModel extends Partial<UnitCreateModel> {
  id: string
  active?: boolean
}

export interface UnitSearchModel {
  skip: number
  take: number
  search?: string
  type?: UnitType
}

export interface UnitImportRow {
  type: UnitType
  tower?: string
  number: string
  area?: number | string | null
  coefficient: number | string
}

export interface CoefficientProposalRow {
  id: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  currentCoefficient: number
  // Null when some active unit has no area.
  suggestedCoefficient: number | null
}

export interface CoefficientProposal {
  rows: CoefficientProposalRow[]
  totalArea: number
  currentTotal: number
  // Active units without area: they block the recalculation.
  missingArea: number
}

export interface RecalculateCoefficientsResult {
  updated: number
  totalCoefficient: number
  message: string
}

export interface UnitImportResult {
  created: number
  updated: number
  totalCoefficient: number
  message: string
}

export interface UnitResidentModel {
  id: string
  unitId: string
  userId: string
  relation: ResidentRelation
  startDate: string | null
  endDate: string | null
  email: string
  firstName: string
  lastName: string
  userActive: boolean
}

export interface UnitResidentCreateModel {
  email: string
  relation: ResidentRelation
  firstName?: string
  lastName?: string
  startDate?: string | null
}

// F1-08: end date of a link (YYYY-MM-DD); may be in the future.
export interface UnitResidentEndModel {
  endDate: string
}

// F1-14: "Mis unidades" (GET /units/mine).
export interface UnitNeighborModel {
  fullName: string
  relation: ResidentRelation
}

export interface MyUnitModel {
  id: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
  relation: ResidentRelation
  startDate: string | null
  // Other people currently linked to the unit (names only).
  others: UnitNeighborModel[]
}

export interface MyCondominiumInfoModel {
  id: string
  name: string
  taxId: string
  address: string
  city: string
  phone: string | null
  email: string | null
}

export interface MyUnitsModel {
  condominium: MyCondominiumInfoModel
  rules: CondominiumRulesModel
  units: MyUnitModel[]
  // Sum of the coefficients of the units the user owns.
  ownedCoefficient: number
}
