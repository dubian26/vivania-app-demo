const coefficientFormatter = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
})

const areaFormatter = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** Coefficient as shown to users: "2,735849 %". */
export const formatCoefficient = (value: number) =>
  `${coefficientFormatter.format(value)} %`

export const formatArea = (value: number | null) =>
  value === null ? "—" : `${areaFormatter.format(value)} m²`

/** Parses user input that may use a decimal comma ("2,5" → 2.5). */
export const parseDecimal = (value: string): number | null => {
  const withoutSpaces = value.replace(/\s/g, "")
  const normalized = withoutSpaces.replace(",", ".")
  if (normalized === "") return null

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return null
  return parsed
}

/** Number shown in an input with decimal comma (2.5 → "2,5"). */
export const toDecimalInput = (value: number | null | undefined) => {
  if (value === null || value === undefined) return ""
  const text = String(value)
  return text.replace(".", ",")
}

/** Count of decimals written in a number (2.75 → 2). */
export const countDecimals = (value: number) => {
  const [, fraction = ""] = String(value).split(".")
  return fraction.length
}

export const COEFFICIENT_TOLERANCE = 0.000001
