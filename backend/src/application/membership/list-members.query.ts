import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListMembersHandler } from './list-members.handler'
import type { MemberResult } from './membership-result'

export class ListMembersQuery extends Query<MemberResult[]> {
  readonly handlerType = ListMembersHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly condominiumId: string) {
    super()
  }
}
