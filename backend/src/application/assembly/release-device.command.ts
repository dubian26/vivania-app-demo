import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ReleaseDeviceHandler } from './release-device.handler'

export class ReleaseDeviceCommand extends Command<IdResult> {
  readonly handlerType = ReleaseDeviceHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; attendeeId: string }) {
    super()
  }
}
