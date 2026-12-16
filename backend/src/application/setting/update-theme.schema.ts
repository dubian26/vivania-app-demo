import { THEMES } from '@/domain/setting/theme'
import { z } from 'zod'

export const updateThemeSchema = z.object({
  theme: z.enum(THEMES, { message: 'El tema no es válido' }),
})
