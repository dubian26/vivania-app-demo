import type { ErrorDetail } from "@/models/error-model"
import { Errors } from "./errors"

// Lightweight equivalents of the backend zod schemas (same messages).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASS_RE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{7,}$/

const PASS_MESSAGE =
  "Password debe tener: al menos una minúscula, " +
  "al menos una mayúscula, al menos un número, " +
  "al menos un caracter especial @$!%*?& y " +
  "mínimo 7 caracteres"

type Rule = (value: unknown) => string | null

export const rules = {
  email: (): Rule => (v) =>
    typeof v === "string" && EMAIL_RE.test(v) ? null : "El email no es válido.",
  password: (): Rule => (v) =>
    typeof v === "string" && PASS_RE.test(v) ? null : PASS_MESSAGE,
  name: (label: "nombre" | "apellido"): Rule => (v) => {
    if (typeof v !== "string" || v.length < 2) return `El ${label} es demasiado corto.`
    if (v.length > 50) return `El ${label} es demasiado largo.`
    return null
  },
  otp: (): Rule => (v) =>
    typeof v === "string" && v.length === 6 ? null : "El código debe tener 6 dígitos.",
  optional: (rule: Rule): Rule => (v) => (v === undefined ? null : rule(v)),
}

/** Throws a Schema.ValidationError with every failing property. */
export function validate<T>(
  input: unknown,
  schema: Partial<Record<keyof T, Rule>>
): T {
  const data = (input ?? {}) as Record<string, unknown>
  const details: ErrorDetail[] = []

  for (const [property, rule] of Object.entries(schema) as [string, Rule][]) {
    const message = rule(data[property])
    if (message) details.push({ property, message })
  }

  if (details.length > 0) throw Errors.validation(details)
  return data as T
}
