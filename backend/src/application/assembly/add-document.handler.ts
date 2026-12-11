import { DOCUMENT_TYPES } from '@/base/models/upload'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { MAX_ASSEMBLY_DOCUMENTS } from '@/domain/assembly/assembly-document'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { UploadService } from '@/application/upload/upload.service'
import { randomUUID } from 'node:crypto'
import type { AddDocumentCommand } from './add-document.command'
import { addDocumentSchema } from './assembly-document.schema'

/**
 * F2-07: attaches a file uploaded with FileUpload to the assembly. Allowed
 * until the assembly finishes (D-026).
 */
@Injectable()
export class AddDocumentHandler
  implements RequestHandler<AddDocumentCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
    private readonly uploadService: UploadService,
  ) { }

  async handle(request: AddDocumentCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(addDocumentSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status === 'FINISHED') throw AssemblyError.Finished()
    const documents = await this.documentRepository.listByAssembly(assembly.id)
    if (documents.length >= MAX_ASSEMBLY_DOCUMENTS) {
      throw AssemblyError.TooManyDocuments(MAX_ASSEMBLY_DOCUMENTS)
    }

    const file = await this.uploadService.take(input.uploadKey, DOCUMENT_TYPES)
    const id = randomUUID()
    await this.documentRepository.insert({
      id,
      assemblyId: assembly.id,
      title: input.title,
      fileName: file.fileName,
      contentType: file.contentType,
      size: file.size,
      storageKey: file.storageKey,
      uploadedBy: this.authService.currentUser().id,
      createdAt: new Date(),
    })
    return { id, message: 'Documento adjuntado a la asamblea.' }
  }
}
