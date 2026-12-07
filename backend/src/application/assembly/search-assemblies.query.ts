import { Query } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import type { Assembly, AssemblyStatus } from '@/domain/assembly/assembly'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { SearchAssembliesHandler } from './search-assemblies.handler'

export interface SearchAssembliesDTO {
  skip: number
  take: number
  status?: AssemblyStatus
}

export type AssemblyResult = ReturnType<Assembly['toResult']>

export class SearchAssembliesQuery extends Query<Result<AssemblyResult>> {
  readonly handlerType = SearchAssembliesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SearchAssembliesDTO) {
    super()
  }
}
