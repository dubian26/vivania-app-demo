import { totalCoefficient, type RollUnit } from './assembly-roll'
import { deskTotals, isPresent, type Attendee } from './desk'
import { SECOND_CALL_MIN_OWNERS } from './second-call'

/** F3-04 (D-031): coefficient present against the frozen roll. */
export interface Quorum {
  /** Sum of the roll coefficients (100 when the roll is complete). */
  totalCoefficient: number
  presentCoefficient: number
  /** Present over total, as a percentage with 4 decimals. */
  presentPercent: number
  /** Threshold of the rules (art. 45: more than half). */
  requiredPercent: number
  /**
   * Present strictly above the threshold; in a second call, at least two
   * owners present or represented (art. 41, D-043).
   */
  reached: boolean
  /** F4-05: the meeting decides with any plural number of owners. */
  secondCall: boolean
  /** Owners present in person or through a proxy. */
  owners: number
  attendees: number
  units: number
  /** People registered who left the room (F3-05). */
  left: number
  /** Registered but absent since a presence check (F3-07). */
  absent: number
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000

/**
 * Owners an attendee stands for: themselves when they bring units of
 * their own, plus each owner who gave them a proxy.
 */
export function ownersOf(attendee: Pick<Attendee, 'units'>) {
  const own = attendee.units.some((unit) => unit.proxyId === null) ? 1 : 0
  const proxies = new Set(
    attendee.units
      .filter((unit) => unit.proxyId !== null)
      .map((unit) => unit.proxyId),
  )
  return own + proxies.size
}

export function quorumOf(
  roll: Pick<RollUnit, 'coefficient'>[],
  attendees: Attendee[],
  requiredPercent: number,
  secondCall = false,
): Quorum {
  const total = totalCoefficient(roll)
  const totals = deskTotals(attendees)
  const presentPercent =
    total > 0 ? round4((totals.coefficient / total) * 100) : 0
  const owners = attendees
    .filter(isPresent)
    .reduce((sum, attendee) => sum + ownersOf(attendee), 0)
  const reached = secondCall
    ? owners >= SECOND_CALL_MIN_OWNERS
    : presentPercent > requiredPercent
  return {
    totalCoefficient: total,
    presentCoefficient: totals.coefficient,
    presentPercent,
    requiredPercent,
    reached,
    secondCall,
    owners,
    attendees: totals.attendees,
    units: totals.units,
    left: totals.left,
    absent: totals.absent,
  }
}

const percent = (value: number) =>
  `${value.toLocaleString('es-CO', { maximumFractionDigits: 4 })} %`

/** "48,5 % presente de más del 50 % requerido". */
export function quorumSummary(quorum: Quorum) {
  if (quorum.secondCall) {
    const owners = quorum.owners === 1 ? 'propietario' : 'propietarios'
    return (
      `${quorum.owners} ${owners} presente; en segunda convocatoria ` +
      `se requieren al menos ${SECOND_CALL_MIN_OWNERS}`
    )
  }
  return (
    `${percent(quorum.presentPercent)} presente; se requiere más del ` +
    percent(quorum.requiredPercent)
  )
}
