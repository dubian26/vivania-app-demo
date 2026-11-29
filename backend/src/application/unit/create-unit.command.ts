import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { UnitType } from '@/domain/unit/unit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { CreateUnitHandler } from './create-unit.handler'

export interface CreateUnitDTO {
  type: UnitType
  tower?: string
  number: string
  area?: number | null
  coefficient: number
}

export class CreateUnitCommand extends Command<IdResult> {
  readonly handlerType = CreateUnitHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CreateUnitDTO) {
    super()
  }
}
