import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { registerProxySchema } from './assembly-proxy.schema'
import { ProxyRegistrar } from './proxy-registrar.service'
import type { RegisterProxyCommand } from './register-proxy.command'

/** F2-08: the administration registers the proxy an owner signed. */
@Injectable()
export class RegisterProxyHandler
  implements RequestHandler<RegisterProxyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly registrar: ProxyRegistrar,
  ) { }

  async handle(request: RegisterProxyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(registerProxySchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    return this.registrar.register({ ...input, assembly, origin: 'ADMIN' })
  }
}
