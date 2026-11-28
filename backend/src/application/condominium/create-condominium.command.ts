import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { CreateCondominiumHandler } from './create-condominium.handler'

export interface CreateCondominiumDTO {
  name: string
  taxId: string
  address: string
  city: string
  phone?: string | null
  email?: string | null
}

export class CreateCondominiumCommand extends Command<IdResult> {
  readonly handlerType = CreateCondominiumHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CreateCondominiumDTO) {
    super()
  }
}
