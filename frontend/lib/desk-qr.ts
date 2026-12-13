// F3-01: what a scanned QR carries. The personal QR holds the token; a
// QR with the public pass link (/asistencia/<token>) also works.
export function tokenFromQr(text: string): string | null {
  const value = text.trim()
  if (!value) return null
  const match = value.match(/\/asistencia\/([^/?#\s]+)/)
  if (match) return decodeURIComponent(match[1])
  if (/^[\w-]+\.[\w-]+(\.[\w-]+)?$/.test(value)) return value
  return null
}
