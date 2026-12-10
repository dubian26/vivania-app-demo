import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { ProxyError } from '@/domain/assembly/proxy-error'
import { proxyRefSchema } from './assembly-proxy.schema'
import type { FileResult } from './file-result'
import type { GetProxyFileQuery } from './get-proxy-file.query'

/** F2-08: the signed proxy carries personal data: editors only. */
@Injectable()
export class GetProxyFileHandler
  implements RequestHandler<GetProxyFileQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) { }

  async handle(request: GetProxyFileQuery): Promise<FileResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(proxyRefSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const proxy = await this.proxyRepository.findById(assembly.id, input.id)
    if (!proxy) throw ProxyError.NotExists()
    if (!proxy.file) throw ProxyError.NoFile()
    const stored = await this.fileStorage.get(proxy.file.key)
    if (!stored) throw ProxyError.NoFile()

    return {
      fileName: proxy.file.name,
      contentType: proxy.file.contentType,
      data: stored.data,
    }
  }
}
