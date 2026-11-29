import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { DeactivateCondominiumHandler } from './deactivate-condominium.handler'

export class DeactivateCondominiumCommand extends Command<IdResult> {
  readonly handlerType = DeactivateCondominiumHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly id: string) {
    super()
  }
}
