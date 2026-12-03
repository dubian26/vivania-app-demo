import { Command } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { RecalculateCoefficientsHandler } from './recalculate-coefficients.handler'

export interface RecalculateCoefficientsResult {
  updated: number
  totalCoefficient: number
  message: string
}

type Result = RecalculateCoefficientsResult

export class RecalculateCoefficientsCommand extends Command<Result> {
  readonly handlerType = RecalculateCoefficientsHandler
  readonly behaviorTypes = [LoggingBehavior]
}
