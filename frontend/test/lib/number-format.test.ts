import {
  countDecimals,
  formatArea,
  formatCoefficient,
  parseDecimal,
  toDecimalInput,
} from "@/lib/number-format"

import { describe, expect, it } from "vitest"
import { isCurrentLink } from "@/lib/date-utility"

const normalizeSpaces = (text: string) => text.replace(/\s/g, " ")

describe("formatos numéricos (es-CO)", () => {
  it("muestra coeficientes con coma decimal y hasta 6 decimales", () => {
    const text = normalizeSpaces(formatCoefficient(2.735849))

    expect(text).toBe("2,735849 %")
  })

  it("muestra el área o un guion cuando falta", () => {
    expect(normalizeSpaces(formatArea(72.5))).toBe("72,5 m²")
    expect(formatArea(null)).toBe("—")
  })

  it("interpreta coma o punto decimal y rechaza texto", () => {
    expect(parseDecimal("2,5")).toBe(2.5)
    expect(parseDecimal(" 3.25 ")).toBe(3.25)
    expect(parseDecimal("")).toBeNull()
    expect(parseDecimal("abc")).toBeNull()
  })

  it("convierte números a texto de entrada y cuenta decimales", () => {
    expect(toDecimalInput(2.5)).toBe("2,5")
    expect(toDecimalInput(null)).toBe("")
    expect(countDecimals(2.735849)).toBe(6)
    expect(countDecimals(10)).toBe(0)
  })
})

describe("isCurrentLink (D-019)", () => {
  const today = "2026-12-06"

  it("una relación sin fecha de fin está vigente", () => {
    expect(isCurrentLink(null, today)).toBe(true)
  })

  it("sigue vigente el mismo día de fin y con fecha futura", () => {
    expect(isCurrentLink("2026-12-06", today)).toBe(true)
    expect(isCurrentLink("2027-01-31T00:00:00.000Z", today)).toBe(true)
  })

  it("termina cuando la fecha de fin ya pasó", () => {
    expect(isCurrentLink("2026-12-05", today)).toBe(false)
  })
})
