import { Query } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import type { Unit, UnitType } from '@/domain/unit/unit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { SearchUnitsHandler } from './search-units.handler'

export interface SearchUnitsDTO {
  skip: number
  take: number
  search?: string
  type?: UnitType
}

export type UnitResult = ReturnType<Unit['toResult']>

export class SearchUnitsQuery extends Query<Result<UnitResult>> {
  readonly handlerType = SearchUnitsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SearchUnitsDTO) {
    super()
  }
}
