import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { documentRefSchema } from './assembly-document.schema'
import type { FileResult } from './file-result'
import type { GetDocumentFileQuery } from './get-document-file.query'

/** F2-07: file of a document, for anyone who sees the assembly. */
@Injectable()
export class GetDocumentFileHandler
  implements RequestHandler<GetDocumentFileQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: GetDocumentFileQuery): Promise<FileResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const input = this.validator.parse(documentRefSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const document = await this.documentRepository.findById(
      assembly.id,
      input.id,
    )
    if (!document) throw AssemblyError.DocumentNotExists()
    const stored = await this.fileStorage.get(document.storageKey)
    if (!stored) throw AssemblyError.DocumentNotExists()

    return {
      fileName: document.fileName,
      contentType: document.contentType,
      data: stored.data,
    }
  }
}
