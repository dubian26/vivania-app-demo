import { z } from 'zod'
import { uploadKeySchema } from '@/application/upload/upload.schema'
import { unitFields } from './unit.schema'

export const MAX_IMPORT_ROWS = 2000

export const importUnitRowSchema = z.object(unitFields)

export const importUnitsSchema = z.object({ uploadKey: uploadKeySchema })

export const importRowsSchema = z.object({
  rows: z
    .array(z.unknown(), { message: 'El archivo no contiene filas' })
    .min(1, 'El archivo no contiene filas')
    .max(
      MAX_IMPORT_ROWS,
      `El archivo admite máximo ${MAX_IMPORT_ROWS} unidades`,
    ),
})
