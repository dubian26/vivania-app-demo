import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetUploadStatusHandler } from './get-upload-status.handler'

export interface UploadStatusResult {
  fileName: string
  uploadedBytes: number
  total: number
  complete: boolean
}

export class GetUploadStatusQuery extends Query<UploadStatusResult> {
  readonly handlerType = GetUploadStatusHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { fileName: string; size: number | string }) {
    super()
  }
}
