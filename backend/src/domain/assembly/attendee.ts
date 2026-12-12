import type { AssemblyStatus } from './assembly'
import type { AssemblyProxy } from './assembly-proxy'
import type { RollUnit } from './assembly-roll'

/** Statuses in which the personal QR is shown (F2-10, D-027). */
export const QR_STATUSES: AssemblyStatus[] = [
  'CONVENED',
  'REGISTRATION',
  'IN_PROGRESS',
  'SUSPENDED',
]

export interface Person {
  userId: string
  email: string
}

/** Why a person of the assembly has no QR. */
export type NoQrReason = 'DELEGATED' | 'PENDING_PROXY' | null

/**
 * F2-10/F2-11: what a person brings to one assembly: their own units of
 * the frozen roll, the proxy they granted and the proxies they hold. The
 * desk (F3-01) uses the same rules.
 */
export interface Attendance {
  units: RollUnit[]
  /** Active (pending or approved) proxy the person granted. */
  granted: AssemblyProxy | null
  /** Pending or approved proxies the person holds. */
  held: AssemblyProxy[]
  /** Takes part in the assembly: owner of the roll or holder. */
  participates: boolean
  /** Entitled to a personal QR (D-027). */
  enabled: boolean
  reason: NoQrReason
}

const holdsFor = (proxy: AssemblyProxy, person: Person) =>
  proxy.holder.userId === person.userId ||
  proxy.holder.email === person.email.trim().toLowerCase()

export function attendanceOf(
  roll: RollUnit[],
  proxies: AssemblyProxy[],
  person: Person,
): Attendance {
  const units = roll.filter((unit) =>
    unit.owners.some((owner) => owner.userId === person.userId),
  )
  const granted =
    proxies.find((p) => p.isActive && p.grantorUserId === person.userId) ??
    null
  const held = proxies.filter((p) => p.isActive && holdsFor(p, person))
  const delegated = granted?.status === 'APPROVED'
  const ownVote = units.length > 0 && !delegated
  const holdsApproved = held.some((p) => p.status === 'APPROVED')
  const enabled = ownVote || holdsApproved

  let reason: NoQrReason = null
  if (!enabled) reason = delegated ? 'DELEGATED' : 'PENDING_PROXY'
  return {
    units,
    granted,
    held,
    participates: units.length > 0 || held.length > 0,
    enabled,
    reason,
  }
}
