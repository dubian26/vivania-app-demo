import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { UserInfo } from '@/base/models/user-info'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UpdateProfileHandler } from './update-profile.handler'

export interface UpdateProfileDTO {
  firstName?: string
  lastName?: string
  password?: string
}

export interface UpdateProfileResult extends IdResult {
  userInfo: UserInfo
}

export class UpdateProfileCommand extends Command<UpdateProfileResult> {
  readonly handlerType = UpdateProfileHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(
    readonly userId: string,
    readonly input: UpdateProfileDTO,
  ) {
    super()
  }
}
