import { createHmac } from 'node:crypto'
import { isPresent, type Attendee } from './desk'

/** D-005: each verification stays open 2 minutes... */
export const VERIFICATION_MS = 2 * 60_000
/** ...and its QR changes every 20 seconds. */
export const CODE_SLOT_MS = 20_000

export interface VerificationResult {
  presentCoefficient: number
  presentPercent: number
  requiredPercent: number
  reached: boolean
  confirmed: number
  absent: number
}

/** F3-06/F3-14 (D-032): presence check with a rotating QR. */
export interface Verification {
  id: string
  assemblyId: string
  number: number
  secret: string
  openedBy: string
  openedByName: string
  openedAt: Date
  closesAt: Date
  closedAt: Date | null
  result: VerificationResult | null
}

export const isOpen = (verification: Verification, at: Date) =>
  verification.closedAt === null && at < verification.closesAt

export const slotOf = (at: Date) => Math.floor(at.getTime() / CODE_SLOT_MS)

/** Code shown in the room during one slot of 20 s. */
export const codeFor = (secret: string, slot: number) =>
  createHmac('sha256', secret).update(String(slot)).digest('hex').slice(0, 10)

/**
 * The current code or the previous one: whoever scanned just before it
 * changed still confirms.
 */
export function isValidCode(
  verification: Verification,
  code: string,
  at: Date,
) {
  const slot = slotOf(at)
  return [slot, slot - 1].some(
    (s) => codeFor(verification.secret, s) === code,
  )
}

/**
 * F3-07 (D-032): who becomes absent when a verification closes. Those in
 * the room who registered before it opened and did not confirm. Whoever
 * arrived at the desk during it counts as confirmed.
 */
export function absentees(
  attendees: Attendee[],
  confirmed: Set<string>,
  openedAt: Date,
): Attendee[] {
  return attendees.filter(
    (attendee) =>
      isPresent(attendee) &&
      attendee.registeredAt < openedAt &&
      !confirmed.has(attendee.id),
  )
}
