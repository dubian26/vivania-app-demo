import { Query } from '@/base/mediator'
import type { AssemblyNotice } from '@/domain/assembly/assembly-roll'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetNoticesHandler } from './get-notices.handler'

export type NoticeResult = AssemblyNotice

export interface NoticesResult {
  assemblyId: string
  sent: number
  failed: number
  notices: NoticeResult[]
}

export class GetNoticesQuery extends Query<NoticesResult> {
  readonly handlerType = GetNoticesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
