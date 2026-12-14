import { Query } from '@/base/mediator'
import type { Attendee } from '@/domain/assembly/desk'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListAttendeesHandler } from './list-attendees.handler'

export type AttendeeResult = Omit<Attendee, 'assemblyId' | 'registeredBy'> & {
  coefficient: number
}

export interface AttendeesResult {
  assemblyId: string
  totals: {
    attendees: number
    units: number
    coefficient: number
    left: number
  }
  attendees: AttendeeResult[]
}

export class ListAttendeesQuery extends Query<AttendeesResult> {
  readonly handlerType = ListAttendeesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
