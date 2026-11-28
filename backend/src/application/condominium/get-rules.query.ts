import { Query } from '@/base/mediator'
import type { CondominiumRules } from '@/domain/condominium/condominium'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetRulesHandler } from './get-rules.handler'

export class GetRulesQuery extends Query<CondominiumRules> {
  readonly handlerType = GetRulesHandler
  readonly behaviorTypes = [LoggingBehavior]
}
