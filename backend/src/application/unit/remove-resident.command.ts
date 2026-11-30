import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { RemoveResidentHandler } from './remove-resident.handler'

export class RemoveResidentCommand extends Command<IdResult> {
  readonly handlerType = RemoveResidentHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(
    readonly unitId: string,
    readonly residentId: string,
  ) {
    super()
  }
}
