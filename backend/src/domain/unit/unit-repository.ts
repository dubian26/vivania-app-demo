import { SearchModel } from '@/base/models/search-model'
import { ResidentRelation, Unit, UnitType } from './unit'
import { UnitResident, UnitResidentDetail } from './unit-resident'

export interface UnitSearchModel extends SearchModel {
  condominiumId: string
  type?: UnitType
}

export interface UnitSummary {
  totalUnits: number
  activeUnits: number
  totalCoefficient: number
  totalArea: number
  /** Active units with coefficient 0 (pending the recalculation). */
  pendingUnits: number
  byType: { type: UnitType; count: number; coefficient: number }[]
}

/** Person who shares a unit with the current user (names only). */
export interface UnitNeighbor {
  fullName: string
  relation: ResidentRelation
}

/** Unit linked to the current user, with the relation they hold in it. */
export interface MyUnit {
  id: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
  relation: ResidentRelation
  startDate: Date | null
  /** Other people linked to the unit (current links only). */
  others: UnitNeighbor[]
}

/** Active unit with its current owners, source of the roll (F2-09). */
export interface RollSource {
  unitId: string
  type: UnitType
  tower: string
  number: string
  coefficient: number
  owners: { userId: string; fullName: string; email: string }[]
}

/** Every method is scoped by condominiumId (tenant isolation). */
export abstract class UnitRepository {
  abstract findById(condominiumId: string, id: string): Promise<Unit | null>
  abstract findByNumber(
    condominiumId: string,
    tower: string,
    number: string,
  ): Promise<Unit | null>
  abstract listAll(condominiumId: string): Promise<Unit[]>
  abstract search(params: UnitSearchModel): Promise<Unit[]>
  abstract totalRows(
    params: Omit<UnitSearchModel, 'skip' | 'take'>,
  ): Promise<number>
  /** Sum of the coefficients of active units, optionally excluding one unit. */
  abstract sumCoefficients(
    condominiumId: string,
    excludeUnitId?: string,
  ): Promise<number>
  abstract summary(condominiumId: string): Promise<UnitSummary>
  abstract insert(unit: Unit): Promise<void>
  abstract update(unit: Unit): Promise<void>

  /**
   * Active units of the condominium where the user has a current link
   * (no end date, or an end date that has not passed).
   */
  abstract listByUser(condominiumId: string, userId: string): Promise<MyUnit[]>

  /** Active units and their current owners, ordered by tower and number. */
  abstract listRollSources(condominiumId: string): Promise<RollSource[]>

  /** Every link of the unit, current and ended (history, F1-08). */
  abstract listResidents(unitId: string): Promise<UnitResidentDetail[]>
  abstract findResident(
    unitId: string,
    residentId: string,
  ): Promise<UnitResident | null>
  /** The user's current link to the unit (no end date or not yet passed). */
  abstract findCurrentResidentByUser(
    unitId: string,
    userId: string,
  ): Promise<UnitResident | null>
  abstract insertResident(resident: UnitResident): Promise<void>
  abstract updateResident(resident: UnitResident): Promise<void>
}
