import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { UpdateRulesCommand } from './update-rules.command'
import { updateRulesSchema } from './update-rules.schema'

@Injectable()
export class UpdateRulesHandler
  implements RequestHandler<UpdateRulesCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly condominiumRepository: CondominiumRepository,
  ) { }

  async handle(request: UpdateRulesCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/reglamento/editar')
    const input = this.validator.parse(updateRulesSchema, request.input)

    if (input.qualifiedMajorityPercent <= 50)
      throw CondominiumError.InvalidRules(
        'La mayoría calificada debe ser superior al 50%.',
      )

    const condominium = await this.condominiumRepository.findById(condominiumId)
    if (!condominium) throw CondominiumError.NotExists()

    condominium.updateRules(input)
    await this.condominiumRepository.update(condominium)

    return { id: condominium.id, message: 'Reglamento actualizado con éxito.' }
  }
}
