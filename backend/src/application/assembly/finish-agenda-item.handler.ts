import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { VotingError } from '@/domain/assembly/voting-error'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { agendaItemRefSchema } from './agenda.schema'
import { newAssemblyEvent } from './assembly-conduct'
import type { FinishAgendaItemCommand } from './finish-agenda-item.command'
import { AssemblyLiveService } from './assembly-live.service'

/**
 * F3-08 (D-029): finishes the item in progress. Finishing the first item
 * fixes the agenda (D-024).
 */
@Injectable()
export class FinishAgendaItemHandler
  implements RequestHandler<FinishAgendaItemCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly live: AssemblyLiveService,
    private readonly votingRepository: VotingRepository,
  ) { }

  async handle(request: FinishAgendaItemCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/conducir')
    const input = this.validator.parse(agendaItemRefSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const item = await this.agendaRepository.findById(assembly.id, input.id)
    if (!item) throw AssemblyError.AgendaItemNotExists()
    if (assembly.status !== 'IN_PROGRESS') throw AssemblyError.NotInProgress()
    if (item.status !== 'IN_PROGRESS') {
      throw AssemblyError.AgendaItemNotInProgress()
    }
    // F3-09: its voting is closed (and counted) first, on purpose.
    const votings = await this.votingRepository.listByAssembly(assembly.id)
    if (votings.some((v) => v.itemId === item.id && v.closedAt === null)) {
      throw VotingError.StillOpen()
    }

    const at = new Date()
    item.finish(at)
    const locks = !assembly.agendaLockedAt
    if (locks) assembly.lockAgenda(at)
    const user = this.authService.currentUser()
    const event = newAssemblyEvent(
      assembly.id,
      'ITEM_FINISHED',
      user,
      at,
      item,
    )
    await this.txManager.run(async () => {
      await this.agendaRepository.update(item)
      if (locks) await this.assemblyRepository.update(assembly)
      await this.eventRepository.insertMany([event])
    })
    this.live.notify(assembly.id, 'assembly')

    const message = locks
      ? `Punto ${item.position} terminado. El orden del día queda fijo.`
      : `Punto ${item.position} terminado.`
    return { id: item.id, message }
  }
}
