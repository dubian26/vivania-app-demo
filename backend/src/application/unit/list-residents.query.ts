import { Query } from '@/base/mediator'
import type { UnitResidentDetail } from '@/domain/unit/unit-resident'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListResidentsHandler } from './list-residents.handler'

export class ListResidentsQuery extends Query<UnitResidentDetail[]> {
  readonly handlerType = ListResidentsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly unitId: string) {
    super()
  }
}
