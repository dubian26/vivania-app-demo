import { LEGAL_ORDINARY_NOTICE_DAYS } from '@/domain/condominium/condominium'
import { z } from 'zod'
import type { UpdateRulesDTO } from './update-rules.command'

const percent = (label: string) =>
  z.coerce
    .number({ message: `${label} debe ser un número` })
    .min(1, `${label} debe ser mayor o igual a 1%`)
    .max(100, `${label} no puede superar el 100%`)
    .refine(
      (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
      `${label} admite máximo 2 decimales`,
    )

export const updateRulesSchema = z.object({
  quorumPercent: percent('El quórum'),
  qualifiedMajorityPercent: percent('La mayoría calificada'),
  maxProxiesPerPerson: z.coerce
    .number()
    .int('El máximo de poderes debe ser un número entero')
    .min(1, 'El máximo de poderes debe ser al menos 1')
    .max(50, 'El máximo de poderes no puede superar 50')
    .nullable(),
  votingBasis: z.enum(['COEFFICIENT', 'UNIT'], {
    message: 'La base de votación no es válida',
  }),
  delinquentCanVote: z.boolean({
    message: 'Indica si los morosos pueden votar',
  }),
  ordinaryNoticeDays: z.coerce
    .number()
    .int('La antelación de la ordinaria debe ser un número entero')
    .min(
      LEGAL_ORDINARY_NOTICE_DAYS,
      'La ordinaria se convoca con al menos 15 días calendario ' +
        '(Ley 675, art. 39)',
    )
    .max(90, 'La antelación de la ordinaria no puede superar 90 días'),
  extraordinaryNoticeDays: z.coerce
    .number()
    .int('La antelación de la extraordinaria debe ser un número entero')
    .min(1, 'La antelación de la extraordinaria debe ser al menos 1 día')
    .max(90, 'La antelación de la extraordinaria no puede superar 90 días'),
  // F4-05: optional so older clients keep working (D-043).
  saturdayIsBusinessDay: z
    .boolean({ message: 'Indica si el sábado es día hábil' })
    .default(true),
}) satisfies z.ZodType<UpdateRulesDTO>
