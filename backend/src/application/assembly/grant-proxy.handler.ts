import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { grantProxySchema } from './assembly-proxy.schema'
import type { GrantProxyCommand } from './grant-proxy.command'
import { ProxyRegistrar } from './proxy-registrar.service'

/**
 * F2-08: an owner of the roll grants their own proxy. No permission path:
 * the registrar checks that the user is in the frozen roll.
 */
@Injectable()
export class GrantProxyHandler
  implements RequestHandler<GrantProxyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly registrar: ProxyRegistrar,
  ) { }

  async handle(request: GrantProxyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    const input = this.validator.parse(grantProxySchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    return this.registrar.register({
      ...input,
      assembly,
      grantorUserId: this.authService.currentUser().id,
      origin: 'OWNER',
    })
  }
}
