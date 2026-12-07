import { z } from 'zod'
import { assemblyFields } from './assembly.schema'

export const createAssemblySchema = z.object(assemblyFields)
