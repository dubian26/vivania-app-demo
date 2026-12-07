import { z } from 'zod'
import { assemblyFields } from './assembly.schema'

export const updateAssemblySchema = z.object({
  id: z.uuid({ message: 'El ID proporcionado no es un UUID válido' }),
  ...assemblyFields,
})
