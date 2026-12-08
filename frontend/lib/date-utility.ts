// Formats an ISO date (YYYY-MM-DD) using the "es-CO" locale.
// UTC is forced so server and client render the same value.
export function formatDate(value: string) {
  if (!value) return "-"

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(value))
}

// Only the day of an ISO date ("08/12/2026"), in UTC like formatDate.
export function formatDay(value: string) {
  if (!value) return "-"

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value))
}

// Today as an ISO day (YYYY-MM-DD) in UTC, the same day the backend uses to
// decide whether a person–unit link is still current.
export function todayIso() {
  const now = new Date()
  const iso = now.toISOString()
  return iso.slice(0, 10)
}

// A person–unit link is current while it has no end date or the end day has
// not passed (the end day itself still counts).
export function isCurrentLink(endDate: string | null, today: string) {
  if (!endDate) return true
  const endDay = endDate.slice(0, 10)
  return endDay >= today
}
