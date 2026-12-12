import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import { GetMyDocumentFileHandler } from './get-my-document-file.handler'

export class GetMyDocumentFileQuery extends Query<FileResult> {
  readonly handlerType = GetMyDocumentFileHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}
