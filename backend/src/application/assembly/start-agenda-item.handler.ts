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
import { agendaItemRefSchema } from './agenda.schema'
import { newAssemblyEvent } from './assembly-conduct'
import type { StartAgendaItemCommand } from './start-agenda-item.command'
import { AssemblyLiveService } from './assembly-live.service'

/**
 * F3-08 (D-029): starts the next item. Items are treated in order, one at
 * a time, while the assembly is in progress.
 */
@Injectable()
export class StartAgendaItemHandler
  implements RequestHandler<StartAgendaItemCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly live: AssemblyLiveService,
  ) { }

  async handle(request: StartAgendaItemCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/conducir')
    const input = this.validator.parse(agendaItemRefSchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const item = items.find((candidate) => candidate.id === input.id)
    if (!item) throw AssemblyError.AgendaItemNotExists()
    if (assembly.status !== 'IN_PROGRESS') throw AssemblyError.NotInProgress()

    const current = items.find((other) => other.status === 'IN_PROGRESS')
    if (current) throw AssemblyError.AgendaItemInProgress(current.position)
    if (item.isStarted) throw AssemblyError.AgendaItemStarted()
    const next = items.find((other) => other.status === 'PENDING')
    if (next && next.id !== item.id) {
      throw AssemblyError.AgendaItemOutOfOrder(next.position)
    }

    const at = new Date()
    item.start(at)
    const user = this.authService.currentUser()
    const event = newAssemblyEvent(assembly.id, 'ITEM_STARTED', user, at, item)
    await this.txManager.run(async () => {
      await this.agendaRepository.update(item)
      await this.eventRepository.insertMany([event])
    })
    this.live.notify(assembly.id, 'assembly')

    return { id: item.id, message: `Punto ${item.position} en curso.` }
  }
}
