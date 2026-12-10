import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { DeleteDocumentHandler } from './delete-document.handler'

export class DeleteDocumentCommand extends Command<IdResult> {
  readonly handlerType = DeleteDocumentHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}
