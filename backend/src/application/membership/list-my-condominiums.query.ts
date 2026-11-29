import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { AccessibleCondominium } from './condominium-access.service'
import { ListMyCondominiumsHandler } from './list-my-condominiums.handler'

export class ListMyCondominiumsQuery extends Query<AccessibleCondominium[]> {
  readonly handlerType = ListMyCondominiumsHandler
  readonly behaviorTypes = [LoggingBehavior]
}
