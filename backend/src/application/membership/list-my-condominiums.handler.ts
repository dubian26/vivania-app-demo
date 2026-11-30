import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import {
  AccessibleCondominium,
  CondominiumAccessService,
} from './condominium-access.service'
import type { ListMyCondominiumsQuery } from './list-my-condominiums.query'

@Injectable()
export class ListMyCondominiumsHandler
  implements RequestHandler<ListMyCondominiumsQuery, AccessibleCondominium[]> {
  constructor(
    private readonly authService: AuthService,
    private readonly accessService: CondominiumAccessService,
  ) { }

  handle(): Promise<AccessibleCondominium[]> {
    return this.accessService.listAccessible(this.authService.currentUser())
  }
}
