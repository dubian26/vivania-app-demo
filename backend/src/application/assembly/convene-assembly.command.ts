import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ConveneAssemblyHandler } from './convene-assembly.handler'

export class ConveneAssemblyCommand extends Command<IdResult> {
  readonly handlerType = ConveneAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly id: string) {
    super()
  }
}
