import { Query } from '@/base/mediator'
import type { UnitSummary } from '@/domain/unit/unit-repository'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetUnitsSummaryHandler } from './get-units-summary.handler'

export class GetUnitsSummaryQuery extends Query<UnitSummary> {
  readonly handlerType = GetUnitsSummaryHandler
  readonly behaviorTypes = [LoggingBehavior]
}
