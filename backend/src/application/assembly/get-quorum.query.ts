import { Query } from '@/base/mediator'
import type { AssemblyStatus } from '@/domain/assembly/assembly'
import type { Quorum } from '@/domain/assembly/quorum'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetQuorumHandler } from './get-quorum.handler'

export interface QuorumResult extends Quorum {
  assemblyId: string
  status: AssemblyStatus
  /**
   * Changes whenever attendance, status or agenda change: screens that
   * poll (demo mode) reload only when it moves.
   */
  version: string
}

export class GetQuorumQuery extends Query<QuorumResult> {
  readonly handlerType = GetQuorumHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
