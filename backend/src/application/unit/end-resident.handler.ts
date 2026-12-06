import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { startOfToday } from '@/domain/unit/unit-resident'
import type { EndResidentCommand } from './end-resident.command'
import { endResidentSchema } from './end-resident.schema'

const ENDED_MESSAGE =
  'Relación finalizada; queda en el historial de la unidad. ' +
  'La persona conserva su acceso a la copropiedad.'

const SCHEDULED_MESSAGE =
  'Fin de la relación programado. Seguirá vigente hasta esa fecha.'

/**
 * Ends a person–unit link (sale, end of lease) instead of deleting it, so
 * the unit keeps its history (F1-08, D-013). The condominium membership is
 * not touched: the person may hold other units or an assembly role.
 */
@Injectable()
export class EndResidentHandler
  implements RequestHandler<EndResidentCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: EndResidentCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/residentes')
    const input = this.validator.parse(endResidentSchema, request.input)

    const unit = await this.unitRepository.findById(
      condominiumId,
      input.unitId,
    )
    if (!unit) throw UnitError.NotExists()

    const resident = await this.unitRepository.findResident(
      unit.id,
      input.residentId,
    )
    if (!resident) throw UnitError.ResidentNotExists()

    const today = startOfToday()
    if (!resident.isCurrent(today)) throw UnitError.ResidentAlreadyEnded()

    const endDate = new Date(input.endDate)
    resident.end(endDate)
    await this.unitRepository.updateResident(resident)

    const scheduled = endDate.getTime() > today.getTime()
    const message = scheduled ? SCHEDULED_MESSAGE : ENDED_MESSAGE
    return { id: resident.id, message }
  }
}
