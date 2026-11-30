import { z } from 'zod'
import type { AddMemberDTO } from './add-member.command'

const optionalName = z
  .string()
  .trim()
  .max(50, 'El nombre es demasiado largo.')
  .optional()

export const addMemberSchema = z.object({
  condominiumId: z.uuid({ message: 'La copropiedad no es válida' }),
  email: z.email({ message: 'El email no es válido.' }),
  roleId: z.uuid({ message: 'El rol no es válido' }),
  firstName: optionalName,
  lastName: optionalName,
}) satisfies z.ZodType<AddMemberDTO>
