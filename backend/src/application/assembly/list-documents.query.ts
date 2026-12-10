import { Query } from '@/base/mediator'
import type { AssemblyDocument } from '@/domain/assembly/assembly-document'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListDocumentsHandler } from './list-documents.handler'

/** The storage key never leaves the API. */
export type DocumentResult = Omit<AssemblyDocument, 'storageKey'>

export class ListDocumentsQuery extends Query<DocumentResult[]> {
  readonly handlerType = ListDocumentsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
