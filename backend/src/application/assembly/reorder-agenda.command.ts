import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ReorderAgendaHandler } from './reorder-agenda.handler'

export interface ReorderAgendaDTO {
  assemblyId: string
  /** Every item id, in the new order. */
  itemIds: string[]
}

export class ReorderAgendaCommand extends Command<IdResult> {
  readonly handlerType = ReorderAgendaHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: ReorderAgendaDTO) {
    super()
  }
}
