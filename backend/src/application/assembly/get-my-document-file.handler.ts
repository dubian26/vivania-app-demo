import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { documentRefSchema } from './assembly-document.schema'
import type { FileResult } from './file-result'
import type { GetMyDocumentFileQuery } from './get-my-document-file.query'
import { loadMyAssembly } from './my-assembly-access'

/** F2-11: a document of the assembly for an owner or holder of it. */
@Injectable()
export class GetMyDocumentFileHandler
  implements RequestHandler<GetMyDocumentFileQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: GetMyDocumentFileQuery): Promise<FileResult> {
    const input = this.validator.parse(documentRefSchema, request.input)
    const { assembly } = await loadMyAssembly(
      {
        authService: this.authService,
        assemblyRepository: this.assemblyRepository,
        rollRepository: this.rollRepository,
        proxyRepository: this.proxyRepository,
      },
      input.assemblyId)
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
