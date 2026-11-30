import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { Condominium } from '@/domain/condominium/condominium'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { randomUUID } from 'node:crypto'
import type { CreateCondominiumCommand } from './create-condominium.command'
import { createCondominiumSchema } from './create-condominium.schema'

@Injectable()
export class CreateCondominiumHandler
  implements RequestHandler<CreateCondominiumCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly authService: AuthService,
  ) { }

  async handle(request: CreateCondominiumCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/nuevo')
    const input = this.validator.parse(createCondominiumSchema, request.input)

    const existing = await this.condominiumRepository.findByTaxId(input.taxId)
    if (existing) throw CondominiumError.TaxIdAlreadyExists()

    const condominium = Condominium.create({
      id: randomUUID(),
      name: input.name,
      taxId: input.taxId,
      address: input.address,
      city: input.city,
      phone: input.phone ?? null,
      email: input.email ?? null,
    })

    await this.condominiumRepository.insert(condominium)
    return { id: condominium.id, message: 'Copropiedad creada con éxito.' }
  }
}
