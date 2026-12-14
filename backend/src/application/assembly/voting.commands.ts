import { Command, Query } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { MajorityType } from '@/domain/assembly/agenda-item'
import type { VotingResult } from '@/domain/assembly/voting'
import type { VotingBasis } from '@/domain/condominium/condominium'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import {
  CloseVotingHandler,
  ListVotingsHandler,
  OpenVotingHandler,
} from './voting.handlers'

interface ItemRef {
  assemblyId: string
  itemId: string
}

export class OpenVotingCommand extends Command<IdResult> {
  readonly handlerType = OpenVotingHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: ItemRef) {
    super()
  }
}

export class CloseVotingCommand extends Command<IdResult> {
  readonly handlerType = CloseVotingHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: ItemRef) {
    super()
  }
}

/** What screens see of a voting: totals only, never who voted what. */
export interface VotingView {
  id: string
  itemId: string
  itemPosition: number
  itemTitle: string
  question: string
  majority: MajorityType
  basis: VotingBasis
  openedByName: string
  openedAt: Date
  closedAt: Date | null
  /** People who voted so far (open) or in total (closed). */
  voters: number
  result: VotingResult | null
}

export class ListVotingsQuery extends Query<VotingView[]> {
  readonly handlerType = ListVotingsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
