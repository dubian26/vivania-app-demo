import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAssemblyHandler } from './get-assembly.handler'
import type { AssemblyResult } from './search-assemblies.query'

/** F4-05: the detail also links the second call of a meeting. */
export type AssemblyDetailResult = AssemblyResult & {
  secondCall: { id: string; scheduledAt: Date } | null
}

export class GetAssemblyQuery extends Query<AssemblyDetailResult> {
  readonly handlerType = GetAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly id: string) {
    super()
  }
}
