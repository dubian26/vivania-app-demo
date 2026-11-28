import { Query } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import type { Condominium } from '@/domain/condominium/condominium'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { SearchCondominiumsHandler } from './search-condominiums.handler'

export interface SearchCondominiumsDTO {
  skip: number
  take: number
  search?: string
}

export type CondominiumResult = ReturnType<Condominium['toResult']>

export class SearchCondominiumsQuery extends Query<Result<CondominiumResult>> {
  readonly handlerType = SearchCondominiumsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SearchCondominiumsDTO) {
    super()
  }
}
