import { Command } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { FinalizeUploadHandler } from './finalize-upload.handler'

export interface FinalizeUploadResult {
  fileName: string
  key: string
}

export class FinalizeUploadCommand extends Command<FinalizeUploadResult> {
  readonly handlerType = FinalizeUploadHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { fileName: string; size: number | string }) {
    super()
  }
}
