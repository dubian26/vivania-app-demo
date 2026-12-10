import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UploadError } from '@/domain/upload/upload-error'
import { UploadRepository } from '@/domain/upload/upload-repository'
import type {
  FinalizeUploadCommand,
  FinalizeUploadResult,
} from './finalize-upload.command'
import { fileRefSchema } from './upload.schema'
import { UploadService } from './upload.service'

/**
 * D-026: joins the file when the last part did not (backup of the
 * FileUpload component).
 */
@Injectable()
export class FinalizeUploadHandler
  implements RequestHandler<FinalizeUploadCommand, FinalizeUploadResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly uploadRepository: UploadRepository,
    private readonly uploadService: UploadService,
  ) { }

  async handle(request: FinalizeUploadCommand): Promise<FinalizeUploadResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const userId = this.authService.currentUser().id
    const input = this.validator.parse(fileRefSchema, request.input)

    const upload = await this.uploadRepository.findUploading(
      condominiumId,
      userId,
      input.fileName,
      input.size,
    )
    if (!upload) throw UploadError.NotExists()
    await this.uploadService.assemble(upload)
    return { fileName: upload.fileName, key: upload.id }
  }
}
