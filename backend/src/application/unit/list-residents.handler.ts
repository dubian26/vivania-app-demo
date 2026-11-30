import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import type { UnitResidentDetail } from '@/domain/unit/unit-resident'
import type { ListResidentsQuery } from './list-residents.query'

@Injectable()
export class ListResidentsHandler
  implements RequestHandler<ListResidentsQuery, UnitResidentDetail[]> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: ListResidentsQuery): Promise<UnitResidentDetail[]> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/residentes')
    this.validator.parse(uuidCheck(), request.unitId)

    // Checking the unit through the tenant filter prevents reading residents
    // of a unit that belongs to another condominium.
    const unit = await this.unitRepository.findById(
      condominiumId,
      request.unitId,
    )
    if (!unit) throw UnitError.NotExists()

    return this.unitRepository.listResidents(unit.id)
  }
}
