import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AgendaItem } from '@/domain/assembly/agenda-item'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { randomUUID } from 'node:crypto'
import {
  createAgendaItemSchema,
  MAX_AGENDA_ITEMS,
  requireEditableAgenda,
} from './agenda.schema'
import type { CreateAgendaItemCommand } from './create-agenda-item.command'

/** F2-03/F2-04: adds an item at the end of the agenda. */
@Injectable()
export class CreateAgendaItemHandler
  implements RequestHandler<CreateAgendaItemCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: CreateAgendaItemCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(createAgendaItemSchema, request.input)

    const assembly = await requireEditableAgenda(
      this.assemblyRepository,
      condominiumId,
      input.assemblyId,
    )
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    if (items.length >= MAX_AGENDA_ITEMS) {
      throw AssemblyError.AgendaTooLong(MAX_AGENDA_ITEMS)
    }

    const item = AgendaItem.create({
      id: randomUUID(),
      assemblyId: assembly.id,
      position: items.length + 1,
      title: input.title,
      description: input.description,
      vote: input.vote,
    })
    await this.agendaRepository.insert(item)

    return { id: item.id, message: 'Punto agregado al orden del día.' }
  }
}
