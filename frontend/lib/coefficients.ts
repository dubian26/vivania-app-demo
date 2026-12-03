// Coefficients proportional to private area (Ley 675 de 2001, art. 27).
// Mirrors backend domain/unit/coefficient-calculator.ts.

const SCALE = 1_000_000
const TOTAL_MICROS = BigInt(100 * SCALE)
const ZERO = BigInt(0)
const ONE = BigInt(1)

export interface AreaItem {
  id: string
  area: number
}

interface Share {
  id: string
  micros: bigint
  remainder: bigint
  index: number
}

const byRemainderDesc = (a: Share, b: Share) => {
  if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1
  return a.index - b.index
}

/**
 * area / total area x 100 for every item, rounded to 6 decimals with the
 * largest-remainder method so the sum is exactly 100%. Empty map when
 * there are no items or no area.
 */
export function proportionalCoefficients(
  items: AreaItem[]
): Map<string, number> {
  const result = new Map<string, number>()
  const cents = items.map((item) => BigInt(Math.round(item.area * 100)))
  const totalCents = cents.reduce((sum, value) => sum + value, ZERO)
  if (items.length === 0 || totalCents <= ZERO) return result

  const shares: Share[] = items.map((item, index) => {
    const scaled = TOTAL_MICROS * cents[index]
    const micros = scaled / totalCents
    const remainder = scaled % totalCents
    return { id: item.id, micros, remainder, index }
  })

  const assigned = shares.reduce((sum, share) => sum + share.micros, ZERO)
  const leftover = Number(TOTAL_MICROS - assigned)
  const ranked = [...shares].sort(byRemainderDesc)
  for (let i = 0; i < leftover; i++) {
    ranked[i].micros += ONE
  }

  for (const share of shares) {
    const micros = Number(share.micros)
    result.set(share.id, micros / SCALE)
  }
  return result
}

/**
 * Suggested coefficient of one unit: its area over the active area of the
 * condominium including it. Null without a positive area.
 */
export function suggestCoefficient(
  area: number,
  othersArea: number
): number | null {
  const total = othersArea + area
  if (area <= 0 || total <= 0) return null

  const share = (area / total) * 100
  return Math.round(share * SCALE) / SCALE
}
