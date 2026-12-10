import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { CancelUploadHandler } from './cancel-upload.handler'

/** By key (completed, not used yet) or by name and size (uploading). */
export type CancelUploadDTO =
  | { key: string }
  | { fileName: string; size: number | string }

export class CancelUploadCommand extends Command<IdResult> {
  readonly handlerType = CancelUploadHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: CancelUploadDTO) {
    super()
  }
}
