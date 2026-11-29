import { z } from 'zod'
import { unitFields } from './unit.schema'

export const createUnitSchema = z.object(unitFields)
