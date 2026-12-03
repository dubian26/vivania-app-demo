import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { CoefficientProposal } from './coefficient-proposal'
import { GetCoefficientProposalHandler } from './get-coefficient-proposal.handler'

export class GetCoefficientProposalQuery extends Query<CoefficientProposal> {
  readonly handlerType = GetCoefficientProposalHandler
  readonly behaviorTypes = [LoggingBehavior]
}
