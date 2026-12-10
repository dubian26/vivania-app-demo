import type { UnitType } from '@/domain/unit/unit'

/** Owner who may vote for a unit of the roll (D-018). */
export interface RollOwner {
  userId: string
  fullName: string
  email: string
}

/**
 * F2-09: unit of the roll frozen when convening (D-025). It copies the
 * unit and its owners so later changes do not alter the assembly.
 */
export interface RollUnit {
  id: string
  assemblyId: string
  unitId: string
  type: UnitType
  tower: string
  number: string
  coefficient: number
  owners: RollOwner[]
}

/** Every owner once, even when they own several units. */
export const rollRecipients = (units: RollUnit[]): RollOwner[] => {
  const byUser = new Map<string, RollOwner>()
  for (const unit of units) {
    for (const owner of unit.owners) {
      if (!byUser.has(owner.userId)) byUser.set(owner.userId, owner)
    }
  }
  return [...byUser.values()]
}

/** Sum rounded to the 6 decimals the coefficients keep. */
export const totalCoefficient = (units: Pick<RollUnit, 'coefficient'>[]) =>
  Math.round(units.reduce((sum, u) => sum + u.coefficient, 0) * 1e6) / 1e6

export type NoticeStatus = 'SENT' | 'FAILED'

/** F2-06: proof of the notice e-mail sent to one owner. */
export interface AssemblyNotice {
  id: string
  assemblyId: string
  userId: string
  fullName: string
  email: string
  status: NoticeStatus
  messageId: string | null
  error: string | null
  attempts: number
  sentAt: Date
}

const DAY_MS = 24 * 60 * 60 * 1000
const COLOMBIA_OFFSET_MS = 5 * 60 * 60 * 1000

/** Calendar day in Colombia (UTC-5), as a UTC midnight timestamp. */
const colombiaDay = (instant: Date) => {
  const local = new Date(instant.getTime() - COLOMBIA_OFFSET_MS)
  return Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
  )
}

/**
 * Calendar days between today and the day of the assembly, both in
 * Colombia (Ley 675 art. 39 counts calendar days).
 */
export const noticeDaysUntil = (scheduledAt: Date, now: Date) =>
  Math.round((colombiaDay(scheduledAt) - colombiaDay(now)) / DAY_MS)

/** Last day (YYYY-MM-DD, Colombia) to convene with the required notice. */
export const lastDayToConvene = (scheduledAt: Date, days: number) =>
  new Date(colombiaDay(scheduledAt) - days * DAY_MS)
    .toISOString()
    .slice(0, 10)
