import { ASSEMBLY_TYPES } from '@/domain/assembly/assembly'
import { z } from 'zod'

/**
 * Colombia has no daylight saving time: every condominium (Ley 675) uses
 * UTC-5, so the date and time typed by the administration are read there.
 */
export const COLOMBIA_OFFSET = '-05:00'

export const toScheduledAt = (date: string, time: string) => {
  const iso = `${date}T${time}:00${COLOMBIA_OFFSET}`
  return new Date(iso)
}

export const assemblyFields = {
  type: z.enum(ASSEMBLY_TYPES, {
    message: 'El tipo de asamblea no es válido',
  }),
  date: z.iso.date({ message: 'La fecha de la asamblea no es válida' }),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener formato HH:mm'),
  location: z
    .string()
    .trim()
    .min(3, 'El lugar de la asamblea es obligatorio')
    .max(150, 'El lugar de la asamblea es demasiado largo'),
}
