const coefficientFormatter = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
})

const areaFormatter = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** Coefficient as shown to users: "2,735849 %". */
export const formatCoefficient = (value: number) => `${coefficientFormatter.format(value)} %`

export const formatArea = (value: number | null) =>
  value === null ? "—" : `${areaFormatter.format(value)} m²`

/** Parses user input that may use a decimal comma ("2,5" → 2.5). */
export const parseDecimal = (value: string): number | null => {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".")
  if (normalized === "") return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export const COEFFICIENT_TOLERANCE = 0.000001
