import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ResendNoticesHandler } from './resend-notices.handler'

export class ResendNoticesCommand extends Command<IdResult> {
  readonly handlerType = ResendNoticesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
