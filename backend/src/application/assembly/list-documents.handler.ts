import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type {
  DocumentResult,
  ListDocumentsQuery,
} from './list-documents.query'

/** F2-07: documents of the assembly, oldest first. */
@Injectable()
export class ListDocumentsHandler
  implements RequestHandler<ListDocumentsQuery, DocumentResult[]> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: ListDocumentsQuery): Promise<DocumentResult[]> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()

    const documents = await this.documentRepository.listByAssembly(assembly.id)
    return documents.map((document) => ({
      id: document.id,
      assemblyId: document.assemblyId,
      title: document.title,
      fileName: document.fileName,
      contentType: document.contentType,
      size: document.size,
      uploadedBy: document.uploadedBy,
      createdAt: document.createdAt,
    }))
  }
}
