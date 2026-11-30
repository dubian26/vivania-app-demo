import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import type { RemoveResidentCommand } from './remove-resident.command'

/**
 * Unlinks a person from a unit. The condominium membership is kept: the
 * person may still be linked to other units (manage it from Copropiedades).
 */
@Injectable()
export class RemoveResidentHandler
  implements RequestHandler<RemoveResidentCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: RemoveResidentCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/residentes')
    this.validator.parse(uuidCheck(), request.unitId)
    this.validator.parse(uuidCheck(), request.residentId)

    const unit = await this.unitRepository.findById(
      condominiumId,
      request.unitId,
    )
    if (!unit) throw UnitError.NotExists()

    const resident = await this.unitRepository.findResident(
      unit.id,
      request.residentId,
    )
    if (!resident) throw UnitError.ResidentNotExists()

    await this.unitRepository.deleteResident(resident.id)
    return { id: resident.id, message: 'Persona desvinculada de la unidad.' }
  }
}
