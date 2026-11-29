import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UpdateMemberHandler } from './update-member.handler'

export interface UpdateMemberDTO {
  condominiumId: string
  membershipId: string
  roleId?: string
  active?: boolean
}

export class UpdateMemberCommand extends Command<IdResult> {
  readonly handlerType = UpdateMemberHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateMemberDTO) {
    super()
  }
}
