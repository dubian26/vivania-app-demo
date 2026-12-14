import { totalCoefficient, type RollUnit } from './assembly-roll'
import { deskTotals, type Attendee } from './desk'

/** F3-04 (D-031): coefficient present against the frozen roll. */
export interface Quorum {
  /** Sum of the roll coefficients (100 when the roll is complete). */
  totalCoefficient: number
  presentCoefficient: number
  /** Present over total, as a percentage with 4 decimals. */
  presentPercent: number
  /** Threshold of the rules (art. 45: more than half). */
  requiredPercent: number
  /** Present strictly above the threshold. */
  reached: boolean
  attendees: number
  units: number
  /** People registered who left the room (F3-05). */
  left: number
  /** Registered but absent since a presence check (F3-07). */
  absent: number
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000

export function quorumOf(
  roll: Pick<RollUnit, 'coefficient'>[],
  attendees: Attendee[],
  requiredPercent: number,
): Quorum {
  const total = totalCoefficient(roll)
  const totals = deskTotals(attendees)
  const presentPercent =
    total > 0 ? round4((totals.coefficient / total) * 100) : 0
  return {
    totalCoefficient: total,
    presentCoefficient: totals.coefficient,
    presentPercent,
    requiredPercent,
    reached: presentPercent > requiredPercent,
    attendees: totals.attendees,
    units: totals.units,
    left: totals.left,
    absent: totals.absent,
  }
}

const percent = (value: number) =>
  `${value.toLocaleString('es-CO', { maximumFractionDigits: 4 })} %`

/** "48,5 % presente de más del 50 % requerido". */
export const quorumSummary = (quorum: Quorum) =>
  `${percent(quorum.presentPercent)} presente; se requiere más del ` +
  percent(quorum.requiredPercent)
