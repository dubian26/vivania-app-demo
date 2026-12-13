import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { AgendaItemRefDTO } from './delete-agenda-item.command'
import { StartAgendaItemHandler } from './start-agenda-item.handler'

export class StartAgendaItemCommand extends Command<IdResult> {
  readonly handlerType = StartAgendaItemHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AgendaItemRefDTO) {
    super()
  }
}
