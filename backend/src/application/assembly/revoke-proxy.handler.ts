import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { ProxyError } from '@/domain/assembly/proxy-error'
import { PROXY_STATUSES_OPEN } from './assembly-proxy.schema'
import type { RevokeProxyCommand } from './revoke-proxy.command'

/** F2-08: the owner revokes their pending or approved proxy. */
@Injectable()
export class RevokeProxyHandler
  implements RequestHandler<RevokeProxyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) { }

  async handle(request: RevokeProxyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (!PROXY_STATUSES_OPEN.includes(assembly.status)) {
      throw ProxyError.Closed()
    }
    const userId = this.authService.currentUser().id
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const mine = proxies.find(
      (proxy) => proxy.grantorUserId === userId && proxy.isActive,
    )
    if (!mine) throw ProxyError.NotActive()

    mine.revoke()
    await this.proxyRepository.update(mine)
    return { id: mine.id, message: 'Poder revocado.' }
  }
}
