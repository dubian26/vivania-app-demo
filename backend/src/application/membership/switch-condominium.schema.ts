import { z } from 'zod'
import type { SwitchCondominiumDTO } from './switch-condominium.command'

export const switchCondominiumSchema = z.object({
  condominiumId: z.uuid({ message: 'La copropiedad no es válida' }).nullable(),
}) satisfies z.ZodType<SwitchCondominiumDTO>
