import { z } from 'zod'
import { unitFields } from './unit.schema'

export const updateUnitSchema = z.object({
  id: z.uuid({ message: 'El ID proporcionado no es un UUID válido' }),
  type: unitFields.type.optional(),
  tower: z
    .string()
    .trim()
    .max(30, 'La torre o bloque es demasiado largo')
    .optional(),
  number: unitFields.number.optional(),
  area: unitFields.area.optional(),
  coefficient: unitFields.coefficient.optional(),
  active: z.boolean().optional(),
})
