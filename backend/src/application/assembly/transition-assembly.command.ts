import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { ConductStatus } from '@/domain/assembly/assembly'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { TransitionAssemblyHandler } from './transition-assembly.handler'

export interface TransitionAssemblyDTO {
  id: string
  status: ConductStatus
}

export class TransitionAssemblyCommand extends Command<IdResult> {
  readonly handlerType = TransitionAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: TransitionAssemblyDTO) {
    super()
  }
}
