import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { DeleteAgendaItemHandler } from './delete-agenda-item.handler'

export interface AgendaItemRefDTO {
  assemblyId: string
  id: string
}

export class DeleteAgendaItemCommand extends Command<IdResult> {
  readonly handlerType = DeleteAgendaItemHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AgendaItemRefDTO) {
    super()
  }
}
