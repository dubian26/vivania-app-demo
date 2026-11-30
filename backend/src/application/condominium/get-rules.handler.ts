import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import type { CondominiumRules } from '@/domain/condominium/condominium'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { GetRulesQuery } from './get-rules.query'

/** Rules (reglamento) of the active condominium. */
@Injectable()
export class GetRulesHandler
  implements RequestHandler<GetRulesQuery, CondominiumRules> {
  constructor(
    private readonly authService: AuthService,
    private readonly condominiumRepository: CondominiumRepository,
  ) { }

  async handle(): Promise<CondominiumRules> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/reglamento/acceso')

    const condominium = await this.condominiumRepository.findById(condominiumId)
    if (!condominium) throw CondominiumError.NotExists()

    return condominium.rules()
  }
}
