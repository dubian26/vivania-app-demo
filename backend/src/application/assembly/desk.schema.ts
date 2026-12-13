import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { z } from 'zod'

/** The scanned QR (token) or a person found by the manual search. */
export const deskInputSchema = z
  .object({
    assemblyId: uuidCheck(),
    token: z.string().trim().min(10).max(2000).optional(),
    subject: z
      .string()
      .trim()
      .regex(/^(user:[0-9a-f-]{36}|doc:\S{3,15})$/, {
        message: 'La persona no es válida',
      })
      .optional(),
  })
  .refine((input) => Boolean(input.token) !== Boolean(input.subject), {
    message: 'Escanea un código QR o elige a una persona',
  })

export const deskSearchSchema = z.object({
  assemblyId: uuidCheck(),
  q: z
    .string()
    .trim()
    .min(2, 'Escribe al menos 2 caracteres')
    .max(60, 'La búsqueda es demasiado larga'),
})
