import { proportionalCoefficients } from '@/domain/unit/coefficient-calculator'

const sumOf = (values: Map<string, number>) => {
  const micros = [...values.values()].map((v) => Math.round(v * 1_000_000))
  return micros.reduce((sum, value) => sum + value, 0)
}

describe('proportionalCoefficients', () => {
  it('splits 100% proportionally to the area', () => {
    const result = proportionalCoefficients([
      { id: 'a', area: 80 },
      { id: 'b', area: 45 },
    ])

    expect(result.get('a')).toBe(64)
    expect(result.get('b')).toBe(36)
  })

  it('adds up to exactly 100% when shares need rounding', () => {
    const items = [
      { id: 'a', area: 1 },
      { id: 'b', area: 1 },
      { id: 'c', area: 1 },
    ]

    const result = proportionalCoefficients(items)

    expect(result.get('a')).toBe(33.333334)
    expect(result.get('b')).toBe(33.333333)
    expect(result.get('c')).toBe(33.333333)
    expect(sumOf(result)).toBe(100_000_000)
  })

  it('matches the seeded Torre Central values', () => {
    const locals = [1, 2, 3, 4].map((n) => ({ id: `l${n}`, area: 80 }))
    const offices = Array.from({ length: 12 }, (_, i) => ({
      id: `o${i}`,
      area: 45,
    }))

    const result = proportionalCoefficients([...locals, ...offices])

    expect(result.get('l1')).toBeCloseTo(9.302326, 6)
    expect(result.get('o0')).toBeCloseTo(5.232558, 6)
    expect(sumOf(result)).toBe(100_000_000)
  })

  it('returns nothing without area', () => {
    expect(proportionalCoefficients([]).size).toBe(0)
    expect(proportionalCoefficients([{ id: 'a', area: 0 }]).size).toBe(0)
  })
})
