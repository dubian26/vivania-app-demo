import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { z } from 'zod'

export const addDocumentSchema = z.object({
  assemblyId: uuidCheck(),
  title: z
    .string()
    .trim()
    .min(3, 'El título del documento es obligatorio')
    .max(150, 'El título del documento es demasiado largo'),
  uploadKey: z.uuid({ message: 'Adjunta un archivo.' }),
})

export const documentRefSchema = z.object({
  assemblyId: uuidCheck(),
  id: uuidCheck(),
})
