import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { PROXY_STATUSES_OPEN } from './assembly-proxy.schema'
import type { ListProxiesQuery, ProxiesResult } from './list-proxies.query'
import { rollOwners } from './proxy-roll'

/** F2-08: proxies of the assembly, newest first, with the rules limit. */
@Injectable()
export class ListProxiesHandler
  implements RequestHandler<ListProxiesQuery, ProxiesResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) { }

  async handle(request: ListProxiesQuery): Promise<ProxiesResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()

    const owners = await rollOwners(this.rollRepository, assembly.id)
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const withProxy = new Set(
      proxies.filter((p) => p.isActive).map((p) => p.grantorUserId),
    )

    return {
      assemblyId: assembly.id,
      open: PROXY_STATUSES_OPEN.includes(assembly.status),
      maxProxiesPerPerson: condominium.rules().maxProxiesPerPerson,
      proxies: proxies.map((proxy) => {
        const props = proxy.toDB()
        const owner = owners.get(props.grantorUserId)
        return {
          id: props.id,
          grantorUserId: props.grantorUserId,
          grantorName: props.grantorName,
          grantorUnits: owner?.units ?? [],
          grantorCoefficient: owner?.coefficient ?? 0,
          holder: props.holder,
          status: props.status,
          origin: props.origin,
          file: props.file
            ? { name: props.file.name, contentType: props.file.contentType }
            : null,
          reviewedAt: props.reviewedAt,
          rejectReason: props.rejectReason,
          createdAt: props.createdAt,
        }
      }),
      availableGrantors: [...owners.values()]
        .filter((owner) => !withProxy.has(owner.userId))
        .map(({ userId, fullName, units, coefficient }) => ({
          userId,
          fullName,
          units,
          coefficient,
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es')),
    }
  }
}
