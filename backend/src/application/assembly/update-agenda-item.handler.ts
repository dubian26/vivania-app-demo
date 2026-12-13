import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { requireEditableAgenda, updateAgendaItemSchema } from './agenda.schema'
import type { UpdateAgendaItemCommand } from './update-agenda-item.command'

@Injectable()
export class UpdateAgendaItemHandler
  implements RequestHandler<UpdateAgendaItemCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: UpdateAgendaItemCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(updateAgendaItemSchema, request.input)

    const assembly = await requireEditableAgenda(
      this.assemblyRepository,
      condominiumId,
      input.assemblyId,
    )
    const item = await this.agendaRepository.findById(assembly.id, input.id)
    if (!item) throw AssemblyError.AgendaItemNotExists()
    if (item.isStarted) throw AssemblyError.AgendaItemStarted()

    item.update({
      title: input.title,
      description: input.description,
      vote: input.vote,
    })
    await this.agendaRepository.update(item)

    return { id: item.id, message: 'Punto actualizado.' }
  }
}
