import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { CreateAgendaItemDTO } from './create-agenda-item.command'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UpdateAgendaItemHandler } from './update-agenda-item.handler'

export type UpdateAgendaItemDTO = CreateAgendaItemDTO & { id: string }

export class UpdateAgendaItemCommand extends Command<IdResult> {
  readonly handlerType = UpdateAgendaItemHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateAgendaItemDTO) {
    super()
  }
}
