import { uuidCheck } from '@/base/util/zod-custom-schemas'
import type { AssemblyStatus } from '@/domain/assembly/assembly'
import { z } from 'zod'

/** Proxies are registered once convened and until the assembly starts. */
export const PROXY_STATUSES_OPEN: AssemblyStatus[] = [
  'CONVENED',
  'REGISTRATION',
]

const holderFields = {
  holderName: z
    .string()
    .trim()
    .min(5, 'El nombre del apoderado es obligatorio')
    .max(101, 'El nombre del apoderado es demasiado largo'),
  holderDocument: z
    .string()
    .trim()
    .regex(/^\d{5,12}$/, 'La cédula debe tener entre 5 y 12 dígitos'),
  holderEmail: z.email({ message: 'El correo del apoderado no es válido' }),
  /** Optional signed proxy, uploaded with FileUpload. */
  uploadKey: uuidCheck().nullable().default(null),
}

export const grantProxySchema = z.object({
  assemblyId: uuidCheck(),
  ...holderFields,
})

export const registerProxySchema = grantProxySchema.extend({
  grantorUserId: uuidCheck(),
})

export const proxyRefSchema = z.object({
  assemblyId: uuidCheck(),
  id: uuidCheck(),
})

export const reviewProxySchema = proxyRefSchema.extend({
  decision: z.enum(['APPROVE', 'REJECT'], {
    message: 'La decisión no es válida',
  }),
  reason: z
    .string()
    .trim()
    .max(300, 'El motivo es demasiado largo')
    .nullable()
    .default(null),
})
