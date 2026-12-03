import { TxManager } from '@/base/contracts/tx-manager'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { buildCoefficientProposal } from './coefficient-proposal'
import type {
  RecalculateCoefficientsCommand,
  RecalculateCoefficientsResult,
} from './recalculate-coefficients.command'

/**
 * Sets the coefficient of every active unit proportional to its private
 * area (the sum ends at exactly 100%). The values are computed again here,
 * not taken from the client. Every active unit needs an area.
 */
@Injectable()
export class RecalculateCoefficientsHandler
  implements
    RequestHandler<
      RecalculateCoefficientsCommand,
      RecalculateCoefficientsResult
    > {
  constructor(
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
    private readonly txManager: TxManager,
  ) { }

  async handle(): Promise<RecalculateCoefficientsResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/editar')

    const units = await this.unitRepository.listAll(condominiumId)
    const proposal = buildCoefficientProposal(units)
    if (proposal.rows.length === 0) throw UnitError.NoActiveUnits()
    if (proposal.missingArea > 0) {
      throw UnitError.MissingArea(proposal.missingArea)
    }

    const byId = new Map(units.map((unit) => [unit.id, unit]))
    const changes = proposal.rows.filter(
      (row) => row.suggestedCoefficient !== row.currentCoefficient,
    )

    await this.txManager.run(async () => {
      for (const row of changes) {
        const unit = byId.get(row.id)
        if (!unit || row.suggestedCoefficient === null) continue
        unit.update({ coefficient: row.suggestedCoefficient })
        await this.unitRepository.update(unit)
      }
    })

    const updated = changes.length
    return {
      updated,
      totalCoefficient: 100,
      message:
        `Coeficientes recalculados por área: ${updated} ` +
        `${updated === 1 ? 'unidad actualizada' : 'unidades actualizadas'}.`,
    }
  }
}
