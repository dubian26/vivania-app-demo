import { Command } from '@/base/mediator'
import type { UploadedChunk } from '@/base/models/upload'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UploadChunkHandler } from './upload-chunk.handler'

export interface UploadChunkDTO {
  fileName: string
  /** Byte of the file where this part starts. */
  start: number | string
  /** Size of the whole file in bytes. */
  total: number | string
  /** Kind of file chosen in the component; returned as is. */
  type?: string
  chunk: UploadedChunk | null
}

export interface UploadChunkResult {
  fileName: string
  uploadedBytes: number
  total: number
  complete: boolean
  /** Upload id to send with the document or proxy, once complete. */
  key: string | null
  type: string
}

export class UploadChunkCommand extends Command<UploadChunkResult> {
  readonly handlerType = UploadChunkHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UploadChunkDTO) {
    super()
  }
}
