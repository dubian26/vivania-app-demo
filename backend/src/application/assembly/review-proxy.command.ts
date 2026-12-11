import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ReviewProxyHandler } from './review-proxy.handler'

export interface ReviewProxyDTO {
  assemblyId: string
  id: string
  decision: 'APPROVE' | 'REJECT'
  reason?: string | null
}

export class ReviewProxyCommand extends Command<IdResult> {
  readonly handlerType = ReviewProxyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: ReviewProxyDTO) {
    super()
  }
}
