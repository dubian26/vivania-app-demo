import { RequestHandler } from '@/base/mediator'
import { PermissionModel } from '@/base/models/permission-model'
import { ContextStorage } from '@/base/util/context-storage'
import { Injectable } from '@/base/util/injectable'
import type { ListMyPermissionsQuery } from './list-my-permissions.query'

/**
 * Effective permissions of the current request (platform role + role in the
 * active condominium), already resolved by JwtAuthGuard. Drives the menu.
 */
@Injectable()
export class ListMyPermissionsHandler
  implements RequestHandler<ListMyPermissionsQuery, PermissionModel[]> {
  constructor(private readonly contextStorage: ContextStorage) { }

  handle(): Promise<PermissionModel[]> {
    return Promise.resolve(this.contextStorage.get()?.permissions ?? [])
  }
}
