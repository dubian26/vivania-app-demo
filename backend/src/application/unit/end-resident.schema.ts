import { z } from 'zod'
import type { EndResidentDTO } from './end-resident.command'

export const endResidentSchema = z.object({
  unitId: z.uuid({ message: 'La unidad no es válida' }),
  residentId: z.uuid({ message: 'La relación no es válida' }),
  endDate: z.iso.date({ message: 'La fecha de fin no es válida' }),
}) satisfies z.ZodType<EndResidentDTO>
