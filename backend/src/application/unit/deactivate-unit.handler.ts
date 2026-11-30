import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import type { DeactivateUnitCommand } from './deactivate-unit.command'

/**
 * Soft delete: inactive units keep their history but stop counting toward
 * the coefficient sum.
 */
@Injectable()
export class DeactivateUnitHandler
  implements RequestHandler<DeactivateUnitCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: DeactivateUnitCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/inactivar')
    this.validator.parse(uuidCheck(), request.id)

    const unit = await this.unitRepository.findById(condominiumId, request.id)
    if (!unit) throw UnitError.NotExists()

    unit.deactivate()
    await this.unitRepository.update(unit)

    return { id: unit.id, message: 'Unidad inactivada con éxito.' }
  }
}
