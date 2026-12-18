import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import type {
  ListMyAssembliesQuery,
  MyAssemblyItem,
} from './list-my-assemblies.query'

/**
 * F2-11: convened assemblies of the active condominium where the person
 * owns a unit of the roll or holds a proxy. Most recent first.
 */
@Injectable()
export class ListMyAssembliesHandler
  implements RequestHandler<ListMyAssembliesQuery, MyAssemblyItem[]> {
  constructor(
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) { }

  async handle(): Promise<MyAssemblyItem[]> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/mis-asambleas/acceso')
    const user = this.authService.currentUser()

    const ids = new Set([
      ...(await this.rollRepository.listAssemblyIdsOfOwner(user.id)),
      ...(await this.proxyRepository.listAssemblyIdsOfHolder(
        user.id,
        user.email,
      )),
    ])
    const items: MyAssemblyItem[] = []
    for (const id of ids) {
      // Tenant first: assemblies of other condominiums are left out.
      const assembly = await this.assemblyRepository.findById(condominiumId, id)
      if (!assembly || assembly.isDraft) continue
      items.push({
        id: assembly.id,
        type: assembly.type,
        scheduledAt: assembly.scheduledAt,
        location: assembly.location,
        status: assembly.status,
        secondCallOf: assembly.secondCallOf,
      })
    }
    return items.sort(
      (a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime(),
    )
  }
}
