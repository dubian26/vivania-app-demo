import { Command } from '@/base/mediator'
import { UserInfo } from '@/base/models/user-info'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { SwitchCondominiumHandler } from './switch-condominium.handler'

export interface SwitchCondominiumDTO {
  // Null leaves the user without an active condominium.
  condominiumId: string | null
}

export class SwitchCondominiumCommand extends Command<UserInfo> {
  readonly handlerType = SwitchCondominiumHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SwitchCondominiumDTO) {
    super()
  }
}
