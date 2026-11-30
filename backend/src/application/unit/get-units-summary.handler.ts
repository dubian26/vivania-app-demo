import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UnitRepository, UnitSummary } from '@/domain/unit/unit-repository'
import type { GetUnitsSummaryQuery } from './get-units-summary.query'

/**
 * Totals of the active condominium: units, area and coefficient sum
 * (should be 100%).
 */
@Injectable()
export class GetUnitsSummaryHandler
  implements RequestHandler<GetUnitsSummaryQuery, UnitSummary> {
  constructor(
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  handle(): Promise<UnitSummary> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/acceso')
    return this.unitRepository.summary(condominiumId)
  }
}
