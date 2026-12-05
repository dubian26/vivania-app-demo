import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetMyUnitsHandler, type MyUnitsResult } from './get-my-units.handler'

export class GetMyUnitsQuery extends Query<MyUnitsResult> {
  readonly handlerType = GetMyUnitsHandler
  readonly behaviorTypes = [LoggingBehavior]
}
