import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { AddDocumentHandler } from './add-document.handler'

export interface AddDocumentDTO {
  assemblyId: string
  title: string
  /** Key of a completed upload (POST /uploads). */
  uploadKey: string
}

export class AddDocumentCommand extends Command<IdResult> {
  readonly handlerType = AddDocumentHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AddDocumentDTO) {
    super()
  }
}
