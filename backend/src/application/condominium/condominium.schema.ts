import { z } from 'zod'

const optionalText = (schema: z.ZodType<string>) =>
  z.preprocess(
    (value) =>
      typeof value === 'string' && value.trim() === '' ? null : value,
    schema.nullable().optional(),
  )

const TAX_ID_MESSAGE =
  'El NIT debe tener entre 6 y 15 dígitos y, opcionalmente, el dígito ' +
  'de verificación (ej. 900123456-1)'

export const condominiumFields = {
  name: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre es demasiado largo'),
  // Colombian NIT: 6-15 digits with an optional verification digit.
  taxId: z
    .string()
    .trim()
    .regex(/^\d{6,15}(-\d)?$/, TAX_ID_MESSAGE),
  address: z
    .string()
    .trim()
    .min(5, 'La dirección es demasiado corta')
    .max(150, 'La dirección es demasiado larga'),
  city: z
    .string()
    .trim()
    .min(2, 'La ciudad es demasiado corta')
    .max(60, 'La ciudad es demasiado larga'),
  phone: optionalText(
    z
      .string()
      .trim()
      .regex(/^\+?[\d\s-]{7,20}$/, 'El teléfono no es válido'),
  ),
  email: optionalText(z.email({ message: 'El email no es válido.' }).max(100)),
}
