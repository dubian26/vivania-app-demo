import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { DeactivateUnitHandler } from './deactivate-unit.handler'

export class DeactivateUnitCommand extends Command<IdResult> {
  readonly handlerType = DeactivateUnitHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly id: string) {
    super()
  }
}
