import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { RemoveMemberHandler } from './remove-member.handler'

export class RemoveMemberCommand extends Command<IdResult> {
  readonly handlerType = RemoveMemberHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(
    readonly condominiumId: string,
    readonly membershipId: string,
  ) {
    super()
  }
}
