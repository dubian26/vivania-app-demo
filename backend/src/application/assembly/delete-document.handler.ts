import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { documentRefSchema } from './assembly-document.schema'
import type { DeleteDocumentCommand } from './delete-document.command'

/** F2-07: removes a document and its file until the assembly finishes. */
@Injectable()
export class DeleteDocumentHandler
  implements RequestHandler<DeleteDocumentCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: DeleteDocumentCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(documentRefSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status === 'FINISHED') throw AssemblyError.Finished()
    const document = await this.documentRepository.findById(
      assembly.id,
      input.id,
    )
    if (!document) throw AssemblyError.DocumentNotExists()

    await this.documentRepository.delete(assembly.id, document.id)
    await this.fileStorage.delete(document.storageKey)
    return { id: document.id, message: 'Documento eliminado.' }
  }
}
