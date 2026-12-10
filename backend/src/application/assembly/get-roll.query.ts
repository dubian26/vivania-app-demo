import { Query } from '@/base/mediator'
import type { RollUnit } from '@/domain/assembly/assembly-roll'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetRollHandler } from './get-roll.handler'

export type RollUnitResult = RollUnit

export interface RollResult {
  assemblyId: string
  /** When the roll was frozen (convenedAt); null while it is a draft. */
  frozenAt: Date | null
  totalCoefficient: number
  totalUnits: number
  /** Units without a current owner: nobody votes for them. */
  unitsWithoutOwner: number
  units: RollUnitResult[]
}

export class GetRollQuery extends Query<RollResult> {
  readonly handlerType = GetRollHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
