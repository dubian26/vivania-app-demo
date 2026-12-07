import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { CreateAssemblyDTO } from './create-assembly.command'
import { UpdateAssemblyHandler } from './update-assembly.handler'

export type UpdateAssemblyDTO = CreateAssemblyDTO & { id: string }

export class UpdateAssemblyCommand extends Command<IdResult> {
  readonly handlerType = UpdateAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateAssemblyDTO) {
    super()
  }
}
