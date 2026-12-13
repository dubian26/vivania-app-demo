import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { TxManager } from '@/base/contracts/tx-manager'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { reorderAgendaSchema, requireEditableAgenda } from './agenda.schema'
import type { ReorderAgendaCommand } from './reorder-agenda.command'

/** Saves a new order; it must name every item exactly once. */
@Injectable()
export class ReorderAgendaHandler
  implements RequestHandler<ReorderAgendaCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: ReorderAgendaCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(reorderAgendaSchema, request.input)

    const assembly = await requireEditableAgenda(
      this.assemblyRepository,
      condominiumId,
      input.assemblyId,
    )
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const byId = new Map(items.map((item) => [item.id, item]))
    const unique = new Set(input.itemIds)
    const sameItems =
      unique.size === input.itemIds.length &&
      unique.size === items.length &&
      input.itemIds.every((id) => byId.has(id))
    if (!sameItems) throw AssemblyError.AgendaOrderMismatch()
    // F3-08: an item already started keeps its place (D-029).
    const moved = items.some(
      (item) => item.isStarted && input.itemIds[item.position - 1] !== item.id,
    )
    if (moved) throw AssemblyError.AgendaItemStarted()

    const ordered = input.itemIds.map((id, index) => {
      const item = byId.get(id)!
      item.moveTo(index + 1)
      return item
    })
    await this.txManager.run(() =>
      this.agendaRepository.savePositions(ordered),
    )

    return { id: assembly.id, message: 'Orden del día actualizado.' }
  }
}
