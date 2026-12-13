import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { AgendaItemRefDTO } from './delete-agenda-item.command'
import { FinishAgendaItemHandler } from './finish-agenda-item.handler'

export class FinishAgendaItemCommand extends Command<IdResult> {
  readonly handlerType = FinishAgendaItemHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AgendaItemRefDTO) {
    super()
  }
}
