import { z } from 'zod'
import { condominiumFields } from './condominium.schema'
import type { CreateCondominiumDTO } from './create-condominium.command'

export const createCondominiumSchema = z.object(
  condominiumFields,
) satisfies z.ZodType<CreateCondominiumDTO>
