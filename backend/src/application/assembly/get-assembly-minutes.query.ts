import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import { GetAssemblyMinutesHandler } from './get-assembly-minutes.handler'

/** F4-01 (D-040): draft of the minutes of a finished assembly, as PDF. */
export class GetAssemblyMinutesQuery extends Query<FileResult> {
  readonly handlerType = GetAssemblyMinutesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
