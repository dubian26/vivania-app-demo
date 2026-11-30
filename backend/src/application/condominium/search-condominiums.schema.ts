import { z } from 'zod'
import type { SearchCondominiumsDTO } from './search-condominiums.query'

export const searchCondominiumsSchema = z.object({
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
}) satisfies z.ZodType<SearchCondominiumsDTO>
