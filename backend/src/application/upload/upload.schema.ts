import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { z } from 'zod'

const fileName = z
  .string()
  .trim()
  .min(1, 'El nombre del archivo es obligatorio')
  .max(255, 'El nombre del archivo es demasiado largo')

// Values from a multipart form arrive as text.
const byteCount = (label: string) =>
  z.coerce
    .number({ message: `${label} no es válido` })
    .int(`${label} no es válido`)

export const fileRefSchema = z.object({
  fileName,
  size: byteCount('El tamaño').min(1, 'El archivo está vacío'),
})

export const chunkSchema = z.object({
  fileName,
  start: byteCount('El inicio de la parte').min(0),
  total: byteCount('El tamaño').min(1, 'El archivo está vacío'),
  type: z.string().trim().max(50).default(''),
})

export const cancelUploadSchema = z.union([
  z.object({ key: uuidCheck() }),
  fileRefSchema,
])

export const uploadKeySchema = uuidCheck()
