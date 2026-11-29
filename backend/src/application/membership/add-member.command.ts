import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { AddMemberHandler } from './add-member.handler'

export interface AddMemberDTO {
  condominiumId: string
  email: string
  roleId: string
  // Required only when the email does not belong to an existing user.
  firstName?: string
  lastName?: string
}

export class AddMemberCommand extends Command<IdResult> {
  readonly handlerType = AddMemberHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AddMemberDTO) {
    super()
  }
}
