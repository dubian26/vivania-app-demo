import { UNIT_TYPES } from '@/domain/unit/unit'
import { z } from 'zod'
import type { SearchUnitsDTO } from './search-units.query'

export const searchUnitsSchema = z.object({
  skip: z.coerce
    .number()
    .int()
    .min(0, { message: 'El valor de skip debe ser mayor o igual a 0' }),
  take: z.coerce
    .number()
    .int()
    .min(1, { message: 'El valor de take debe estar entre 1 y 100' })
    .max(100, { message: 'El valor de take debe estar entre 1 y 100' }),
  search: z.string().trim().optional(),
  type: z
    .enum(UNIT_TYPES, { message: 'El tipo de unidad no es válido' })
    .optional(),
}) satisfies z.ZodType<SearchUnitsDTO>
