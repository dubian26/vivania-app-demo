import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { AssemblyType } from '@/domain/assembly/assembly'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { CreateAssemblyHandler } from './create-assembly.handler'

export interface CreateAssemblyDTO {
  type: AssemblyType
  /** YYYY-MM-DD, Colombia time. */
  date: string
  /** HH:mm (24 h), Colombia time. */
  time: string
  location: string
}

export class CreateAssemblyCommand extends Command<IdResult> {
  readonly handlerType = CreateAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CreateAssemblyDTO) {
    super()
  }
}
