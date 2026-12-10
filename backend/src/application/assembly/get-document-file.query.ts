import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import { GetDocumentFileHandler } from './get-document-file.handler'

export class GetDocumentFileQuery extends Query<FileResult> {
  readonly handlerType = GetDocumentFileHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}
