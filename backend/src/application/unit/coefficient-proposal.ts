import { proportionalCoefficients } from '@/domain/unit/coefficient-calculator'
import { roundCoefficient, Unit, UnitType } from '@/domain/unit/unit'

export interface CoefficientProposalRow {
  id: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  currentCoefficient: number
  /** Null when some active unit has no area (nothing can be proposed). */
  suggestedCoefficient: number | null
}

export interface CoefficientProposal {
  rows: CoefficientProposalRow[]
  totalArea: number
  currentTotal: number
  /** Active units without area: they block the recalculation. */
  missingArea: number
}

const compareUnits = (a: Unit, b: Unit) => {
  const towers = a.tower.localeCompare(b.tower, 'es', { numeric: true })
  if (towers !== 0) return towers
  return a.number.localeCompare(b.number, 'es', { numeric: true })
}

/**
 * Coefficients of the active units recalculated from their private area.
 * Shared by the preview query and the command that applies it, so both
 * always agree.
 */
export function buildCoefficientProposal(units: Unit[]): CoefficientProposal {
  const active = units.filter((unit) => unit.active)
  const sorted = active.sort(compareUnits)
  const withoutArea = sorted.filter((unit) => !unit.area)
  const missingArea = withoutArea.length

  const items = sorted.map((unit) => ({ id: unit.id, area: unit.area ?? 0 }))
  const canPropose = missingArea === 0
  const suggested = canPropose
    ? proportionalCoefficients(items)
    : new Map<string, number>()

  const rows = sorted.map((unit) => ({
    id: unit.id,
    type: unit.type,
    tower: unit.tower,
    number: unit.number,
    area: unit.area,
    currentCoefficient: unit.coefficient,
    suggestedCoefficient: suggested.get(unit.id) ?? null,
  }))

  const area = sorted.reduce((sum, unit) => sum + (unit.area ?? 0), 0)
  const totalArea = Math.round(area * 100) / 100
  const current = sorted.reduce((sum, unit) => sum + unit.coefficient, 0)
  const currentTotal = roundCoefficient(current)

  return { rows, totalArea, currentTotal, missingArea }
}
