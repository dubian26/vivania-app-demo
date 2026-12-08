import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { AddUsualAgendaItemsHandler } from './add-usual-agenda-items.handler'

export class AddUsualAgendaItemsCommand extends Command<IdResult> {
  readonly handlerType = AddUsualAgendaItemsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
