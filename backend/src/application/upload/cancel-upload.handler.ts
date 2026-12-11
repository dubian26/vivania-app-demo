import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UploadError } from '@/domain/upload/upload-error'
import { UploadRepository } from '@/domain/upload/upload-repository'
import type { CancelUploadCommand } from './cancel-upload.command'
import { cancelUploadSchema } from './upload.schema'
import { UploadService } from './upload.service'

/**
 * D-026: the user removes a file from the FileUpload list. An upload
 * already taken by a document or a proxy is not touched.
 */
@Injectable()
export class CancelUploadHandler
  implements RequestHandler<CancelUploadCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly uploadRepository: UploadRepository,
    private readonly uploadService: UploadService,
  ) { }

  async handle(request: CancelUploadCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const userId = this.authService.currentUser().id
    const input = this.validator.parse(cancelUploadSchema, request.input)

    const upload =
      'key' in input
        ? await this.uploadRepository.findById(condominiumId, input.key)
        : await this.uploadRepository.findUploading(
          condominiumId,
          userId,
          input.fileName,
          input.size,
        )
    if (!upload || upload.userId !== userId || upload.status === 'USED') {
      throw UploadError.NotExists()
    }
    await this.uploadService.discard(upload)
    return { id: upload.id, message: 'Carga cancelada.' }
  }
}
