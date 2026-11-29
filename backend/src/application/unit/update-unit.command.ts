import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { CreateUnitDTO } from './create-unit.command'
import { UpdateUnitHandler } from './update-unit.handler'
import { LoggingBehavior } from '@/shared/util/logging-behavior'

export type UpdateUnitDTO = Partial<CreateUnitDTO> & {
  id: string
  active?: boolean
}

export class UpdateUnitCommand extends Command<IdResult> {
  readonly handlerType = UpdateUnitHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateUnitDTO) {
    super()
  }
}
