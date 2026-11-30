import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { DeactivateCondominiumCommand } from './deactivate-condominium.command'

/**
 * Soft delete: the condominium keeps its units and history but nobody can
 * select it until it is reactivated.
 */
@Injectable()
export class DeactivateCondominiumHandler
  implements RequestHandler<DeactivateCondominiumCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly authService: AuthService,
  ) { }

  async handle(request: DeactivateCondominiumCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/inactivar')
    this.validator.parse(uuidCheck(), request.id)

    const condominium = await this.condominiumRepository.findById(request.id)
    if (!condominium) throw CondominiumError.NotExists()

    condominium.deactivate()
    await this.condominiumRepository.update(condominium)

    return { id: request.id, message: 'Copropiedad inactivada con éxito.' }
  }
}
