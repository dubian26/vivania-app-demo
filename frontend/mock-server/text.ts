import type { MockContext } from "./http"

// Small helpers shared by the mock handlers. Each one does a single step so
// the handlers read top-down and are easy to debug.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = (value: unknown): value is string => {
  if (typeof value !== "string") return false
  return EMAIL_RE.test(value)
}

/** Lower-cased, trimmed text used for case-insensitive comparisons. */
export function normalizeText(value: string) {
  const trimmed = value.trim()
  return trimmed.toLowerCase()
}

/** True when `value` contains the (already normalized) search term. */
export function containsTerm(value: string, term: string) {
  const normalized = normalizeText(value)
  return normalized.includes(term)
}

/** Parses numbers that may come as text with a decimal comma ("2,5"). */
export function toNumber(value: unknown) {
  if (typeof value !== "string") return Number(value)

  const trimmed = value.trim()
  const withDot = trimmed.replace(",", ".")
  return Number(withDot)
}

export function hasMaxDecimals(value: number, decimals: number) {
  const factor = 10 ** decimals
  const scaled = value * factor
  const difference = Math.round(scaled) - scaled
  return Math.abs(difference) < 1e-6
}

/** Rounds to the 6 decimals stored for coefficients. */
export function round6(value: number) {
  const scaled = Math.round(value * 1_000_000)
  return scaled / 1_000_000
}

export interface Page {
  skip: number
  take: number
  term: string | undefined
}

/** Reads ?skip, ?take (1-100) and ?search from the query string. */
export function readPage(ctx: MockContext): Page {
  const rawSkip = Number(ctx.query.get("skip") ?? 0)
  const rawTake = Number(ctx.query.get("take") ?? 10)
  const rawTerm = ctx.query.get("search")

  const skip = Math.max(0, rawSkip)
  const take = Math.min(100, Math.max(1, rawTake))
  const term = rawTerm ? normalizeText(rawTerm) : undefined

  return { skip, take, term: term || undefined }
}

export function paginate<T>(items: T[], page: Page) {
  const end = page.skip + page.take
  const data = items.slice(page.skip, end)
  return { totalRows: items.length, data }
}
