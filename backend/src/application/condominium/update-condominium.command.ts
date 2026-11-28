import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { CreateCondominiumDTO } from './create-condominium.command'
import { UpdateCondominiumHandler } from './update-condominium.handler'

export type UpdateCondominiumDTO = Partial<CreateCondominiumDTO> & {
  id: string
  active?: boolean
}

export class UpdateCondominiumCommand extends Command<IdResult> {
  readonly handlerType = UpdateCondominiumHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateCondominiumDTO) {
    super()
  }
}
