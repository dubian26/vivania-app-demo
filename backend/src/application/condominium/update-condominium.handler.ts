import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { UpdateCondominiumCommand } from './update-condominium.command'
import { updateCondominiumSchema } from './update-condominium.schema'

@Injectable()
export class UpdateCondominiumHandler
  implements RequestHandler<UpdateCondominiumCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly authService: AuthService,
  ) { }

  async handle(request: UpdateCondominiumCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/editar')
    const { id, ...input } = this.validator.parse(
      updateCondominiumSchema,
      request.input,
    )

    const condominium = await this.condominiumRepository.findById(id)
    if (!condominium) throw CondominiumError.NotExists()

    if (input.taxId && input.taxId !== condominium.taxId) {
      const existing = await this.condominiumRepository.findByTaxId(input.taxId)
      if (existing) throw CondominiumError.TaxIdAlreadyExists()
    }

    condominium.update(input)
    await this.condominiumRepository.update(condominium)

    return { id, message: 'Copropiedad actualizada con éxito.' }
  }
}
