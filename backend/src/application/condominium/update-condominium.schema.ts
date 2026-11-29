import { z } from 'zod'
import { condominiumFields } from './condominium.schema'
import type { UpdateCondominiumDTO } from './update-condominium.command'

export const updateCondominiumSchema = z.object({
  id: z.uuid({ message: 'El ID proporcionado no es un UUID válido' }),
  name: condominiumFields.name.optional(),
  taxId: condominiumFields.taxId.optional(),
  address: condominiumFields.address.optional(),
  city: condominiumFields.city.optional(),
  phone: condominiumFields.phone,
  email: condominiumFields.email,
  active: z.boolean().optional(),
}) satisfies z.ZodType<UpdateCondominiumDTO>
