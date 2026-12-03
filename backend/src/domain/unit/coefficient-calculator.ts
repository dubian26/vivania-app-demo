/** Millionths of a percent: coefficients are stored with 6 decimals. */
const SCALE = 1_000_000
const TOTAL_MICROS = BigInt(100 * SCALE)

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
 * Coefficients proportional to the private area of each unit (Ley 675 de
 * 2001, art. 27): area / total area x 100, rounded to 6 decimals.
 *
 * Plain rounding can leave the sum at 99.999999% or 100.000001%, so the
 * largest-remainder method assigns the leftover millionths to the units
 * whose exact share was cut the most. The result always adds up to exactly
 * 100%. Returns an empty map when there are no items or no area.
 */
export function proportionalCoefficients(
  items: AreaItem[],
): Map<string, number> {
  const result = new Map<string, number>()
  // Areas have up to 2 decimals: work in integer hundredths (exact math).
  const cents = items.map((item) => BigInt(Math.round(item.area * 100)))
  const totalCents = cents.reduce((sum, value) => sum + value, 0n)
  if (items.length === 0 || totalCents <= 0n) return result

  const shares: Share[] = items.map((item, index) => {
    const scaled = TOTAL_MICROS * cents[index]
    const micros = scaled / totalCents
    const remainder = scaled % totalCents
    return { id: item.id, micros, remainder, index }
  })

  const assigned = shares.reduce((sum, share) => sum + share.micros, 0n)
  const leftover = Number(TOTAL_MICROS - assigned)
  const ranked = [...shares].sort(byRemainderDesc)
  for (let i = 0; i < leftover; i++) {
    ranked[i].micros += 1n
  }

  for (const share of shares) {
    const micros = Number(share.micros)
    result.set(share.id, micros / SCALE)
  }
  return result
}
