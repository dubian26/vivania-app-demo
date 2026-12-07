import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { randomUUID } from 'node:crypto'
import { toScheduledAt } from './assembly.schema'
import type { CreateAssemblyCommand } from './create-assembly.command'
import { createAssemblySchema } from './create-assembly.schema'

/** F2-01: the assembly starts as a draft of the active condominium. */
@Injectable()
export class CreateAssemblyHandler
  implements RequestHandler<CreateAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async handle(request: CreateAssemblyCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/nuevo')
    const input = this.validator.parse(createAssemblySchema, request.input)

    const scheduledAt = toScheduledAt(input.date, input.time)
    if (scheduledAt.getTime() <= Date.now()) throw AssemblyError.DateInPast()

    const assembly = Assembly.create({
      id: randomUUID(),
      condominiumId,
      type: input.type,
      modality: 'IN_PERSON',
      scheduledAt,
      location: input.location,
    })

    await this.assemblyRepository.insert(assembly)
    return { id: assembly.id, message: 'Asamblea creada como borrador.' }
  }
}
