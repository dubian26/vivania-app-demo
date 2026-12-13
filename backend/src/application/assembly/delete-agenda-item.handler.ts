import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { TxManager } from '@/base/contracts/tx-manager'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { agendaItemRefSchema, requireEditableAgenda } from './agenda.schema'
import type { DeleteAgendaItemCommand } from './delete-agenda-item.command'

/**
 * Removes an item and renumbers the rest. Nothing is voted before the
 * first item finishes, so the removal is physical (D-024).
 */
@Injectable()
export class DeleteAgendaItemHandler
  implements RequestHandler<DeleteAgendaItemCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: DeleteAgendaItemCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(agendaItemRefSchema, request.input)

    const assembly = await requireEditableAgenda(
      this.assemblyRepository,
      condominiumId,
      input.assemblyId,
    )
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const item = items.find((candidate) => candidate.id === input.id)
    if (!item) throw AssemblyError.AgendaItemNotExists()
    if (item.isStarted) throw AssemblyError.AgendaItemStarted()

    const rest = items.filter((item) => item.id !== input.id)
    rest.forEach((item, index) => item.moveTo(index + 1))
    await this.txManager.run(async () => {
      await this.agendaRepository.delete(assembly.id, input.id)
      await this.agendaRepository.savePositions(rest)
    })

    return { id: input.id, message: 'Punto eliminado del orden del día.' }
  }
}
