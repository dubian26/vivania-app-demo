import { uuidCheck } from '@/base/util/zod-custom-schemas'
import {
  MAJORITY_TYPES,
  MAX_VOTE_ANSWERS,
  MIN_VOTE_ANSWERS,
} from '@/domain/assembly/agenda-item'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { z } from 'zod'

/** Long enough for any real assembly; keeps the screen usable. */
export const MAX_AGENDA_ITEMS = 50

/**
 * D-034: answers of a multiple-choice question, 2 to 10, distinct. An
 * empty list (or none) means Sí/No/Abstención.
 */
export const voteAnswersSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Escribe cada opción')
      .max(120, 'Cada opción admite máximo 120 caracteres'),
  )
  .max(MAX_VOTE_ANSWERS, `Máximo ${MAX_VOTE_ANSWERS} opciones`)
  .refine((list) => list.length === 0 || list.length >= MIN_VOTE_ANSWERS, {
    message: `Escribe al menos ${MIN_VOTE_ANSWERS} opciones`,
  })
  .refine(
    (list) =>
      new Set(list.map((option) => option.toLocaleLowerCase('es')))
        .size === list.length,
    { message: 'Las opciones no se pueden repetir' },
  )
  .default([])

export const agendaItemFields = {
  assemblyId: uuidCheck(),
  title: z
    .string()
    .trim()
    .min(3, 'El título del punto es obligatorio')
    .max(200, 'El título del punto es demasiado largo'),
  description: z
    .string()
    .max(1000, 'La descripción es demasiado larga')
    .nullable()
    .default(null),
  vote: z
    .object({
      question: z
        .string()
        .trim()
        .min(5, 'La pregunta de la votación es obligatoria')
        .max(300, 'La pregunta de la votación es demasiado larga'),
      majority: z.enum(MAJORITY_TYPES, {
        message: 'La mayoría requerida no es válida',
      }),
      options: voteAnswersSchema,
      secret: z.boolean().default(false),
    })
    .nullable()
    .default(null),
}

export const createAgendaItemSchema = z.object(agendaItemFields)

export const updateAgendaItemSchema = z.object({
  ...agendaItemFields,
  id: uuidCheck(),
})

export const agendaItemRefSchema = z.object({
  assemblyId: uuidCheck(),
  id: uuidCheck(),
})

export const reorderAgendaSchema = z.object({
  assemblyId: uuidCheck(),
  itemIds: z.array(uuidCheck()).max(MAX_AGENDA_ITEMS),
})

/**
 * The agenda changes while drafting and, once convened, until the first
 * item of the assembly is finished (D-024).
 */
export const requireEditableAgenda = async (
  repository: AssemblyRepository,
  condominiumId: string,
  id: string,
) => {
  const assembly = await repository.findById(condominiumId, id)
  if (!assembly) throw AssemblyError.NotExists()
  if (!assembly.agendaEditable) throw AssemblyError.AgendaLocked()
  return assembly
}
