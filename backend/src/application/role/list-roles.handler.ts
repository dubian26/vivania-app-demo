import { Injectable } from '@/base/util/injectable'
import { RequestHandler } from '@/base/mediator'
import { RoleRepository } from '@/domain/role/role-repository'
import type { ListRolesQuery } from './list-roles.query'

@Injectable()
export class ListRolesHandler
  implements RequestHandler<ListRolesQuery, unknown[]> {
  constructor(private readonly roleRepository: RoleRepository) { }

  async handle(request: ListRolesQuery): Promise<unknown[]> {
    const scope =
      request.scope === 'PLATFORM' || request.scope === 'CONDOMINIUM'
        ? request.scope
        : undefined
    const roles = await this.roleRepository.listAll(scope)
    return roles.map((role) => role.toResult())
  }
}
