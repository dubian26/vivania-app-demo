import { z } from 'zod'

const optionalName = z
  .string()
  .trim()
  .max(50, 'El nombre es demasiado largo.')
  .optional()

export const addResidentSchema = z.object({
  unitId: z.uuid({ message: 'La unidad no es válida' }),
  email: z.email({ message: 'El email no es válido.' }),
  relation: z.enum(['OWNER', 'TENANT', 'RESIDENT'], {
    message: 'La relación con la unidad no es válida',
  }),
  firstName: optionalName,
  lastName: optionalName,
  startDate: z.preprocess(
    (value) => (value === '' ? null : value),
    z.iso
      .date({ message: 'La fecha de inicio no es válida' })
      .nullable()
      .optional(),
  ),
})
