import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { LeaveMyAssemblyHandler } from './leave-my-assembly.handler'

export class LeaveMyAssemblyCommand extends Command<IdResult> {
  readonly handlerType = LeaveMyAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
