import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAssemblyHandler } from './get-assembly.handler'
import type { AssemblyResult } from './search-assemblies.query'

export class GetAssemblyQuery extends Query<AssemblyResult> {
  readonly handlerType = GetAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly id: string) {
    super()
  }
}
