import { Query } from '@/base/mediator'
import type { DeskPreview } from '@/domain/assembly/desk'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { DeskInput } from './desk.service'
import { PreviewCheckInHandler } from './preview-check-in.handler'

export class PreviewCheckInQuery extends Query<DeskPreview> {
  readonly handlerType = PreviewCheckInHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: DeskInput) {
    super()
  }
}
