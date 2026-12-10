import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UploadRepository } from '@/domain/upload/upload-repository'
import type {
  GetUploadStatusQuery,
  UploadStatusResult,
} from './get-upload-status.query'
import { fileRefSchema } from './upload.schema'

/** D-026: bytes already received, so a paused upload resumes there. */
@Injectable()
export class GetUploadStatusHandler
  implements RequestHandler<GetUploadStatusQuery, UploadStatusResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly uploadRepository: UploadRepository,
  ) { }

  async handle(request: GetUploadStatusQuery): Promise<UploadStatusResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const userId = this.authService.currentUser().id
    const input = this.validator.parse(fileRefSchema, request.input)

    const upload = await this.uploadRepository.findUploading(
      condominiumId,
      userId,
      input.fileName,
      input.size,
    )
    const uploadedBytes = upload?.receivedBytes ?? 0
    return {
      fileName: input.fileName,
      uploadedBytes,
      total: input.size,
      complete: false,
    }
  }
}
