import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { MajorityType } from '@/domain/assembly/agenda-item'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { CreateAgendaItemHandler } from './create-agenda-item.handler'

export interface CreateAgendaItemDTO {
  assemblyId: string
  title: string
  description?: string | null
  vote?: { question: string; majority: MajorityType; options?: string[] } | null
}

export class CreateAgendaItemCommand extends Command<IdResult> {
  readonly handlerType = CreateAgendaItemHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CreateAgendaItemDTO) {
    super()
  }
}
