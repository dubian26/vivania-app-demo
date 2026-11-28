import { z } from 'zod'
import type { UpdateMemberDTO } from './update-member.command'

export const updateMemberSchema = z.object({
  condominiumId: z.uuid({ message: 'La copropiedad no es válida' }),
  membershipId: z.uuid({ message: 'El miembro no es válido' }),
  roleId: z.uuid({ message: 'El rol no es válido' }).optional(),
  active: z.boolean().optional(),
}) satisfies z.ZodType<UpdateMemberDTO>
