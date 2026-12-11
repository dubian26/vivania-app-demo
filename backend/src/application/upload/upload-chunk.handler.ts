import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import {
  hasUploadExtension,
  MAX_UPLOAD_BYTES,
  sniffUploadType,
} from '@/base/models/upload'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { Upload } from '@/domain/upload/upload'
import { UploadError } from '@/domain/upload/upload-error'
import { UploadRepository } from '@/domain/upload/upload-repository'
import { randomUUID } from 'node:crypto'
import type {
  UploadChunkCommand,
  UploadChunkResult,
} from './upload-chunk.command'
import { chunkSchema } from './upload.schema'
import { UploadService } from './upload.service'

/**
 * D-026: stores one part of a file. Parts arrive in order; the first one
 * starts the upload and the last one joins the file.
 */
@Injectable()
export class UploadChunkHandler
  implements RequestHandler<UploadChunkCommand, UploadChunkResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly uploadRepository: UploadRepository,
    private readonly uploadService: UploadService,
  ) { }

  async handle(request: UploadChunkCommand): Promise<UploadChunkResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const userId = this.authService.currentUser().id
    const input = this.validator.parse(chunkSchema, request.input)
    const { chunk } = request.input

    if (!hasUploadExtension(input.fileName)) throw UploadError.InvalidType()
    if (input.total > MAX_UPLOAD_BYTES) throw UploadError.TooLarge()
    if (!chunk || chunk.data.length === 0) throw UploadError.Missing()
    if (chunk.truncated) throw UploadError.ChunkTooLarge()
    if (input.start + chunk.data.length > input.total) {
      throw UploadError.TooLarge()
    }

    let upload = await this.uploadRepository.findUploading(
      condominiumId,
      userId,
      input.fileName,
      input.total,
    )
    const isNew = upload === null
    if (!upload) {
      if (input.start !== 0) throw UploadError.OutOfOrder(0)
      upload = Upload.start({
        id: randomUUID(),
        condominiumId,
        userId,
        fileName: input.fileName,
        size: input.total,
      })
    }
    if (input.start > upload.receivedBytes) {
      throw UploadError.OutOfOrder(upload.receivedBytes)
    }
    // Reject a disguised file from its first bytes, before storing it.
    if (input.start === 0 && !sniffUploadType(chunk.data, input.fileName)) {
      throw UploadError.InvalidType()
    }

    await this.fileStorage.put(
      upload.partKey(input.start),
      chunk.data,
      'application/octet-stream',
    )
    upload.receive(input.start, chunk.data.length)
    if (isNew) await this.uploadRepository.insert(upload)
    else await this.uploadRepository.update(upload)
    if (upload.isReceived) await this.uploadService.assemble(upload)

    return {
      fileName: upload.fileName,
      uploadedBytes: upload.receivedBytes,
      total: upload.size,
      complete: upload.status === 'COMPLETED',
      key: upload.status === 'COMPLETED' ? upload.id : null,
      type: input.type,
    }
  }
}
