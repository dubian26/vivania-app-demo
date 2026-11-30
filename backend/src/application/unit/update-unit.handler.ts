import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { roundCoefficient } from '@/domain/unit/unit'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { COEFFICIENT_TOLERANCE } from './unit.schema'
import type { UpdateUnitCommand } from './update-unit.command'
import { updateUnitSchema } from './update-unit.schema'

@Injectable()
export class UpdateUnitHandler
  implements RequestHandler<UpdateUnitCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: UpdateUnitCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/editar')
    const { id, ...input } = this.validator.parse(
      updateUnitSchema,
      request.input,
    )

    const unit = await this.unitRepository.findById(condominiumId, id)
    if (!unit) throw UnitError.NotExists()

    const tower = input.tower ?? unit.tower
    const number = input.number ?? unit.number
    if (tower !== unit.tower || number !== unit.number) {
      const duplicate = await this.unitRepository.findByNumber(
        condominiumId,
        tower,
        number,
      )
      if (duplicate && duplicate.id !== unit.id) throw UnitError.AlreadyExists()
    }

    const active = input.active ?? unit.active
    const coefficient = input.coefficient ?? unit.coefficient
    if (active) {
      const othersTotal = await this.unitRepository.sumCoefficients(
        condominiumId,
        unit.id,
      )
      const total = roundCoefficient(othersTotal + coefficient)
      if (total > 100 + COEFFICIENT_TOLERANCE) {
        throw UnitError.CoefficientOverflow(total)
      }
    }

    unit.update(input)
    await this.unitRepository.update(unit)

    return { id: unit.id, message: 'Unidad actualizada con éxito.' }
  }
}
