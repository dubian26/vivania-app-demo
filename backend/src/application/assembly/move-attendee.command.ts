import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { MoveAttendeeHandler } from './move-attendee.handler'

export interface MoveAttendeeInput {
  assemblyId: string
  attendeeId: string
  /** LEFT records the exit; RETURNED, the return to the room. */
  kind: 'LEFT' | 'RETURNED'
}

export class MoveAttendeeCommand extends Command<IdResult> {
  readonly handlerType = MoveAttendeeHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: MoveAttendeeInput) {
    super()
  }
}
