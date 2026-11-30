import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { roundCoefficient, Unit } from '@/domain/unit/unit'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { randomUUID } from 'node:crypto'
import type { CreateUnitCommand } from './create-unit.command'
import { createUnitSchema } from './create-unit.schema'
import { COEFFICIENT_TOLERANCE } from './unit.schema'

@Injectable()
export class CreateUnitHandler
  implements RequestHandler<CreateUnitCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: CreateUnitCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/nuevo')
    const input = this.validator.parse(createUnitSchema, request.input)

    const duplicate = await this.unitRepository.findByNumber(
      condominiumId,
      input.tower,
      input.number,
    )
    if (duplicate) throw UnitError.AlreadyExists()

    const currentTotal =
      await this.unitRepository.sumCoefficients(condominiumId)
    const total = roundCoefficient(currentTotal + input.coefficient)
    if (total > 100 + COEFFICIENT_TOLERANCE) {
      throw UnitError.CoefficientOverflow(total)
    }

    const unit = Unit.create({
      id: randomUUID(),
      condominiumId,
      type: input.type,
      tower: input.tower,
      number: input.number,
      area: input.area,
      coefficient: input.coefficient,
    })

    await this.unitRepository.insert(unit)
    return { id: unit.id, message: 'Unidad creada con éxito.' }
  }
}
