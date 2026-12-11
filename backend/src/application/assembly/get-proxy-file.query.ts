import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import { GetProxyFileHandler } from './get-proxy-file.handler'

export class GetProxyFileQuery extends Query<FileResult> {
  readonly handlerType = GetProxyFileHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}
