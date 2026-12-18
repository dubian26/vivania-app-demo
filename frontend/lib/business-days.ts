/**
 * F4-05 (D-043): when an assembly cannot meet for lack of quorum, a new
 * meeting is held on the third business day after it, at 8:00 p. m.,
 * and decides with any plural number of owners (Ley 675, art. 41).
 * Mirrors backend src/domain/assembly/second-call.ts: keep both in sync.
 * Used by the demo server and to preview the date on screen.
 */

/** Colombia has no daylight saving time: always UTC-5. */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
/** 8:00 p. m. in Bogotá is 01:00 UTC of the next day. */
const SECOND_CALL_HOUR_UTC = 25
const BUSINESS_DAYS = 3

/** Owners needed to decide in a second call: "número plural". */
export const SECOND_CALL_MIN_OWNERS = 2

/** A calendar day as a UTC midnight, to count days without zones. */
const utcDay = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month - 1, day))

const addDays = (day: Date, days: number) =>
  new Date(day.getTime() + days * DAY_MS)

const isoDay = (day: Date) => day.toISOString().slice(0, 10)

/** The calendar day in Bogotá of an instant, as a UTC midnight. */
export function bogotaDay(at: Date): Date {
  const local = new Date(at.getTime() - BOGOTA_OFFSET_MS)
  return utcDay(
    local.getUTCFullYear(),
    local.getUTCMonth() + 1,
    local.getUTCDate()
  )
}

/** Easter Sunday (anonymous Gregorian algorithm). */
function easter(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return utcDay(year, month, day)
}

/** Ley 51 de 1983: these holidays move to the next Monday. */
const nextMonday = (day: Date) => {
  const weekday = day.getUTCDay()
  if (weekday === 1) return day
  return addDays(day, (8 - weekday) % 7)
}

/** Public holidays of Colombia in a year, as YYYY-MM-DD. */
export function colombianHolidays(year: number): Set<string> {
  const fixed = [
    utcDay(year, 1, 1),
    utcDay(year, 5, 1),
    utcDay(year, 7, 20),
    utcDay(year, 8, 7),
    utcDay(year, 12, 8),
    utcDay(year, 12, 25),
  ]
  const moved = [
    utcDay(year, 1, 6),
    utcDay(year, 3, 19),
    utcDay(year, 6, 29),
    utcDay(year, 8, 15),
    utcDay(year, 10, 12),
    utcDay(year, 11, 1),
    utcDay(year, 11, 11),
  ].map(nextMonday)
  const sunday = easter(year)
  const religious = [
    addDays(sunday, -3),
    addDays(sunday, -2),
    nextMonday(addDays(sunday, 39)),
    nextMonday(addDays(sunday, 60)),
    nextMonday(addDays(sunday, 68)),
  ]
  return new Set([...fixed, ...moved, ...religious].map(isoDay))
}

export function isBusinessDay(day: Date, saturdayCounts: boolean) {
  const weekday = day.getUTCDay()
  if (weekday === 0) return false
  if (weekday === 6 && !saturdayCounts) return false
  return !colombianHolidays(day.getUTCFullYear()).has(isoDay(day))
}

/**
 * Third business day after the meeting without quorum, at 8:00 p. m. in
 * Bogotá. Counted from the later of the meeting day and today, so the
 * date is never in the past when the meeting closes late.
 */
export function secondCallAt(
  scheduledAt: Date,
  saturdayCounts: boolean,
  now = new Date()
): Date {
  const meeting = bogotaDay(scheduledAt)
  const today = bogotaDay(now)
  let day = meeting > today ? meeting : today
  let counted = 0
  while (counted < BUSINESS_DAYS) {
    day = addDays(day, 1)
    if (isBusinessDay(day, saturdayCounts)) counted += 1
  }
  return new Date(day.getTime() + SECOND_CALL_HOUR_UTC * 60 * 60 * 1000)
}
