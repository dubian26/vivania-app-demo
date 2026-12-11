import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GrantProxyHandler } from './grant-proxy.handler'
import type { RegisterProxyDTO } from './register-proxy.command'

export type GrantProxyDTO = Omit<RegisterProxyDTO, 'grantorUserId'>

export class GrantProxyCommand extends Command<IdResult> {
  readonly handlerType = GrantProxyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: GrantProxyDTO) {
    super()
  }
}
