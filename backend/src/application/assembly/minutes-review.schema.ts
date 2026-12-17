import { uuidCheck } from '@/base/util/zod-custom-schemas'
import {
  MAX_COMMISSION,
  MAX_OBSERVATIONS,
  MAX_SUMMARY,
} from '@/domain/assembly/minutes-review'
import { z } from 'zod'

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} admite hasta ${max} caracteres`)

const COMMISSION_LIMIT =
  `La comisión verificadora admite hasta ${MAX_COMMISSION} personas`

export const saveMinutesReviewSchema = z.object({
  assemblyId: uuidCheck(),
  presidentId: uuidCheck().nullable(),
  secretaryId: uuidCheck().nullable(),
  commissionIds: z
    .array(uuidCheck())
    .max(MAX_COMMISSION, COMMISSION_LIMIT),
  summaries: z.record(z.string(), text(MAX_SUMMARY, 'El resumen')),
  observations: text(MAX_OBSERVATIONS, 'Las observaciones').nullable(),
})

export const signedMinutesSchema = z.object({
  assemblyId: uuidCheck(),
  uploadKey: z.uuid({ message: 'Adjunta el acta firmada.' }),
})
