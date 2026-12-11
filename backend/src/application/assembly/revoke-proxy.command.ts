import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { RevokeProxyHandler } from './revoke-proxy.handler'

export class RevokeProxyCommand extends Command<IdResult> {
  readonly handlerType = RevokeProxyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
