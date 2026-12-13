import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { DeskInput } from './desk.service'
import { RegisterAttendeeHandler } from './register-attendee.handler'

export class RegisterAttendeeCommand extends Command<IdResult> {
  readonly handlerType = RegisterAttendeeHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: DeskInput) {
    super()
  }
}
