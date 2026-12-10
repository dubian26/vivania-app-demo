import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { Command, Query, RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import {
  checkUpload,
  cleanFileName,
  type UploadedFile,
} from '@/base/models/upload'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import {
  type AssemblyDocument,
  AssemblyDocumentRepository,
  MAX_ASSEMBLY_DOCUMENTS,
} from '@/domain/assembly/assembly-document'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

// F2-07: documents sent with the notice (D-026). They can be added or
// removed until the assembly finishes; the files live in FileStorage.

export type DocumentResult = Omit<AssemblyDocument, 'storageKey'>

export interface DownloadResult {
  fileName: string
  contentType: string
  data: Buffer
}

const refSchema = z.object({ assemblyId: uuidCheck(), id: uuidCheck() })
const uploadSchema = z.object({
  assemblyId: uuidCheck(),
  title: z
    .string()
    .trim()
    .min(3, 'El título del documento es obligatorio')
    .max(150, 'El título del documento es demasiado largo'),
})

const toResult = (document: AssemblyDocument): DocumentResult => ({
  id: document.id,
  assemblyId: document.assemblyId,
  title: document.title,
  fileName: document.fileName,
  contentType: document.contentType,
  size: document.size,
  uploadedBy: document.uploadedBy,
  createdAt: document.createdAt,
})

/** Loads the assembly of the active condominium after the permission. */
async function loadAssembly(
  authService: AuthService,
  repository: AssemblyRepository,
  path: '/asambleas/acceso' | '/asambleas/editar',
  assemblyId: string,
) {
  const condominiumId = authService.requireCondominiumId()
  authService.authorizedTo(path)
  const assembly = await repository.findById(condominiumId, assemblyId)
  if (!assembly) throw AssemblyError.NotExists()
  return assembly
}

// --- List -----------------------------------------------------------------

export class ListDocumentsQuery extends Query<DocumentResult[]> {
  readonly handlerType = ListDocumentsHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly assemblyId: string) {
    super()
  }
}

@Injectable()
export class ListDocumentsHandler implements RequestHandler<
  ListDocumentsQuery,
  DocumentResult[]
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) {}

  async handle(request: ListDocumentsQuery): Promise<DocumentResult[]> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      '/asambleas/acceso',
      id,
    )
    const documents = await this.documentRepository.listByAssembly(assembly.id)
    return documents.map(toResult)
  }
}

// --- Upload ---------------------------------------------------------------

export interface UploadDocumentDTO {
  assemblyId: string
  title: string
  file: UploadedFile | null
}

export class UploadDocumentCommand extends Command<IdResult> {
  readonly handlerType = UploadDocumentHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: UploadDocumentDTO) {
    super()
  }
}

@Injectable()
export class UploadDocumentHandler implements RequestHandler<
  UploadDocumentCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) {}

  async handle(request: UploadDocumentCommand): Promise<IdResult> {
    const { file } = request.input
    const input = this.validator.parse(uploadSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      '/asambleas/editar',
      input.assemblyId,
    )
    if (assembly.status === 'FINISHED') throw AssemblyError.Finished()
    const type = checkUpload(file)

    const documents = await this.documentRepository.listByAssembly(assembly.id)
    if (documents.length >= MAX_ASSEMBLY_DOCUMENTS) {
      throw AssemblyError.TooManyDocuments(MAX_ASSEMBLY_DOCUMENTS)
    }

    const id = randomUUID()
    const storageKey =
      `condominiums/${assembly.condominiumId}/assemblies/${assembly.id}/` +
      `documents/${id}`
    await this.fileStorage.put(storageKey, file!.data, type)
    await this.documentRepository.insert({
      id,
      assemblyId: assembly.id,
      title: input.title,
      fileName: cleanFileName(file!.fileName, type),
      contentType: type,
      size: file!.data.length,
      storageKey,
      uploadedBy: this.authService.currentUser().id,
      createdAt: new Date(),
    })

    return { id, message: 'Documento adjuntado a la asamblea.' }
  }
}

// --- Download -------------------------------------------------------------

export class DownloadDocumentQuery extends Query<DownloadResult> {
  readonly handlerType = DownloadDocumentHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}

@Injectable()
export class DownloadDocumentHandler implements RequestHandler<
  DownloadDocumentQuery,
  DownloadResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) {}

  async handle(request: DownloadDocumentQuery): Promise<DownloadResult> {
    const input = this.validator.parse(refSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      '/asambleas/acceso',
      input.assemblyId,
    )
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

// --- Delete ---------------------------------------------------------------

export class DeleteDocumentCommand extends Command<IdResult> {
  readonly handlerType = DeleteDocumentHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}

@Injectable()
export class DeleteDocumentHandler implements RequestHandler<
  DeleteDocumentCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) {}

  async handle(request: DeleteDocumentCommand): Promise<IdResult> {
    const input = this.validator.parse(refSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      '/asambleas/editar',
      input.assemblyId,
    )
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
