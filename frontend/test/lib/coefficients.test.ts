import {
  proportionalCoefficients,
  suggestCoefficient,
} from "@/lib/coefficients"

import { describe, expect, it } from "vitest"

const sumOf = (values: Map<string, number>) => {
  let micros = 0
  for (const value of values.values()) {
    micros += Math.round(value * 1_000_000)
  }
  return micros / 1_000_000
}

describe("proportionalCoefficients (art. 27)", () => {
  it("reparte por área y suma exactamente 100 %", () => {
    const items = [
      { id: "a", area: 72.5 },
      { id: "b", area: 60 },
      { id: "c", area: 60 },
      { id: "d", area: 72.5 },
    ]

    const result = proportionalCoefficients(items)

    expect(result.get("a")).toBeCloseTo(27.358491, 6)
    expect(result.get("b")).toBeCloseTo(22.641509, 6)
    expect(sumOf(result)).toBe(100)
  })

  it("asigna los residuos al mayor resto (tres unidades iguales)", () => {
    const items = [
      { id: "a", area: 10 },
      { id: "b", area: 10 },
      { id: "c", area: 10 },
    ]

    const result = proportionalCoefficients(items)

    // 33.333333 x 3 = 99.999999: the first one takes the missing micro.
    expect(result.get("a")).toBe(33.333334)
    expect(result.get("b")).toBe(33.333333)
    expect(result.get("c")).toBe(33.333333)
    expect(sumOf(result)).toBe(100)
  })

  it("devuelve un mapa vacío sin unidades o sin área", () => {
    expect(proportionalCoefficients([]).size).toBe(0)

    const noArea = [
      { id: "a", area: 0 },
      { id: "b", area: 0 },
    ]
    expect(proportionalCoefficients(noArea).size).toBe(0)
  })

  it("una unidad de área 0 queda con coeficiente 0 (pendiente)", () => {
    const items = [
      { id: "a", area: 50 },
      { id: "b", area: 0 },
    ]

    const result = proportionalCoefficients(items)

    expect(result.get("a")).toBe(100)
    expect(result.get("b")).toBe(0)
  })
})

describe("suggestCoefficient", () => {
  it("calcula el coeficiente de una unidad sobre el área activa", () => {
    expect(suggestCoefficient(72.5, 2577.5)).toBe(2.735849)
    expect(suggestCoefficient(50, 50)).toBe(50)
  })

  it("no sugiere nada sin un área positiva", () => {
    expect(suggestCoefficient(0, 100)).toBeNull()
    expect(suggestCoefficient(-5, 100)).toBeNull()
  })
})
