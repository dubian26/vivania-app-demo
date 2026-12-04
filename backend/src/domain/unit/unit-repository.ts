import { SearchModel } from '@/base/models/search-model'
import { Unit, UnitType } from './unit'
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

  abstract listResidents(unitId: string): Promise<UnitResidentDetail[]>
  abstract findResident(
    unitId: string,
    residentId: string,
  ): Promise<UnitResident | null>
  abstract findResidentByUser(
    unitId: string,
    userId: string,
  ): Promise<UnitResident | null>
  abstract insertResident(resident: UnitResident): Promise<void>
  abstract deleteResident(id: string): Promise<void>
}
