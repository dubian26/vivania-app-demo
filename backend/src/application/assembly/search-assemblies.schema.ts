import { ASSEMBLY_STATUSES } from '@/domain/assembly/assembly'
import { z } from 'zod'
import type { SearchAssembliesDTO } from './search-assemblies.query'

export const searchAssembliesSchema = z.object({
  skip: z.coerce
    .number()
    .int()
    .min(0, { message: 'El valor de skip debe ser mayor o igual a 0' }),
  take: z.coerce
    .number()
    .int()
    .min(1, { message: 'El valor de take debe estar entre 1 y 100' })
    .max(100, { message: 'El valor de take debe estar entre 1 y 100' }),
  status: z
    .enum(ASSEMBLY_STATUSES, { message: 'El estado no es válido' })
    .optional(),
}) satisfies z.ZodType<SearchAssembliesDTO>
