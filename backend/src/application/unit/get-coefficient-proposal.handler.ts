import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UnitRepository } from '@/domain/unit/unit-repository'
import {
  buildCoefficientProposal,
  type CoefficientProposal,
} from './coefficient-proposal'
import type { GetCoefficientProposalQuery } from './get-coefficient-proposal.query'

/**
 * Preview of the coefficients recalculated by area: current vs suggested
 * value of every active unit. Changes nothing.
 */
@Injectable()
export class GetCoefficientProposalHandler
  implements RequestHandler<GetCoefficientProposalQuery, CoefficientProposal> {
  constructor(
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(): Promise<CoefficientProposal> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/editar')
    const units = await this.unitRepository.listAll(condominiumId)
    return buildCoefficientProposal(units)
  }
}
