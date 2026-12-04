import { UNIT_TYPES } from '@/domain/unit/unit'
import { z } from 'zod'

const maxDecimals = (value: number, decimals: number) => {
  const factor = 10 ** decimals
  const scaled = value * factor
  const difference = Math.round(scaled) - scaled
  return Math.abs(difference) < 1e-6
}

// Accepts "2,735849" (Spanish decimal comma) as well as numbers.
const toNumber = (value: unknown) => {
  if (typeof value !== 'string') return value

  const trimmed = value.trim()
  const withDot = trimmed.replace(',', '.')
  return Number(withDot)
}

const decimal = (message: string) => {
  const number = z.number({ message })
  const finite = number.refine(Number.isFinite, message)
  return z.preprocess(toNumber, finite)
}

export const unitFields = {
  type: z.enum(UNIT_TYPES, { message: 'El tipo de unidad no es válido' }),
  tower: z
    .string()
    .trim()
    .max(30, 'La torre o bloque es demasiado largo')
    .default(''),
  number: z
    .string()
    .trim()
    .min(1, 'El número de la unidad es obligatorio')
    .max(20, 'El número de la unidad es demasiado largo')
    .regex(
      /^[\p{L}\d\s\-_/.#]+$/u,
      'El número de la unidad contiene caracteres no válidos',
    ),
  area: z.preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    decimal('El área debe ser un número')
      .refine((value) => value > 0, 'El área debe ser mayor a 0')
      .refine((value) => value < 100_000_000, 'El área es demasiado grande')
      .refine(
        (value) => maxDecimals(value, 2),
        'El área admite máximo 2 decimales',
      )
      .nullable(),
  ),
  coefficient: decimal('El coeficiente debe ser un número')
    // 0 = still unknown: the unit is registered and the coefficients are
    // normalized later with the recalculation by area.
    .refine((value) => value >= 0, 'El coeficiente no puede ser negativo')
    .refine((value) => value <= 100, 'El coeficiente no puede superar el 100%')
    .refine(
      (value) => maxDecimals(value, 6),
      'El coeficiente admite máximo 6 decimales',
    ),
}

/** Tolerance when comparing coefficient sums against 100%. */
export const COEFFICIENT_TOLERANCE = 0.000001
