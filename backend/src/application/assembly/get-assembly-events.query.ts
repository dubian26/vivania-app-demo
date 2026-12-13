import { Query } from '@/base/mediator'
import type { AssemblyEvent } from '@/domain/assembly/assembly-event'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAssemblyEventsHandler } from './get-assembly-events.handler'

export type AssemblyEventResult = Omit<AssemblyEvent, 'assemblyId'>

export class GetAssemblyEventsQuery extends Query<AssemblyEventResult[]> {
  readonly handlerType = GetAssemblyEventsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
