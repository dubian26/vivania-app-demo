import { Command, Query } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { ProposalStatus } from '@/domain/assembly/proposal'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import {
  CreateProposalHandler,
  ListProposalsHandler,
  WithdrawProposalHandler,
} from './proposal.handlers'

export interface CreateProposalInput {
  assemblyId: string
  title: string
  description?: string | null
  proposerName: string
}

/** F5-03 (D-044): recorded in the item being treated. */
export class CreateProposalCommand extends Command<IdResult> {
  readonly handlerType = CreateProposalHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CreateProposalInput) {
    super()
  }
}

export class WithdrawProposalCommand extends Command<IdResult> {
  readonly handlerType = WithdrawProposalHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}

export interface ProposalView {
  id: string
  number: number
  itemId: string
  itemPosition: number
  itemTitle: string
  title: string
  description: string | null
  proposerName: string
  status: ProposalStatus
  createdByName: string
  createdAt: Date
  withdrawnAt: Date | null
  /** Votings that decided it, oldest first (see /votings). */
  votingIds: string[]
}

export class ListProposalsQuery extends Query<ProposalView[]> {
  readonly handlerType = ListProposalsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
