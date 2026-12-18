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

/** Without a question, the one prepared in the agenda is voted. */
export interface OpenVotingInput extends ItemRef {
  question?: string
  majority?: MajorityType
  /** D-034: answers of a multiple-choice question; none = Sí/No. */
  options?: string[]
  /** F5-02 (D-044): secret; the planned vote says it for itself. */
  secret?: boolean
  /** F5-03 (D-044): the proposal of this item put to the vote. */
  proposalId?: string
}

export class OpenVotingCommand extends Command<IdResult> {
  readonly handlerType = OpenVotingHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: OpenVotingInput) {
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
  /** The question prepared in the agenda, or one written live. */
  planned: boolean
  question: string
  majority: MajorityType
  /** D-034: answers of a multiple-choice question; [] = Sí/No. */
  options: string[]
  /** F5-02 (D-044): nobody can see who voted what. */
  secret: boolean
  /** F5-03 (D-044): the proposal it decides. */
  proposalId: string | null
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
