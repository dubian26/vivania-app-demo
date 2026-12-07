// Every condominium is in Colombia (UTC-5, no daylight saving time), so
// assembly dates are typed and shown there whatever the browser's zone.
export const COLOMBIA_TIME_ZONE = "America/Bogota"
const COLOMBIA_OFFSET = "-05:00"
const OFFSET_MS = 5 * 60 * 60 * 1000

// Instant of a date (YYYY-MM-DD) and time (HH:mm) typed in Colombia.
export function toScheduledAt(date: string, time: string) {
  const iso = `${date}T${time}:00${COLOMBIA_OFFSET}`
  return new Date(iso)
}

// Splits an instant into the date and time inputs (Colombia time).
export function toScheduleInputs(scheduledAt: string) {
  const instant = new Date(scheduledAt)
  const shifted = new Date(instant.getTime() - OFFSET_MS)
  const iso = shifted.toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

// "sábado, 15 de marzo de 2027" in Colombia time.
export function formatAssemblyDate(scheduledAt: string) {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(scheduledAt))
}

// "7:00 p. m." in Colombia time.
export function formatAssemblyTime(scheduledAt: string) {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(scheduledAt))
}

// True when the typed date and time are still ahead of `now`.
export function isFutureSchedule(date: string, time: string, now: Date) {
  if (!date || !time) return false
  const scheduledAt = toScheduledAt(date, time)
  return scheduledAt.getTime() > now.getTime()
}
