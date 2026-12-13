import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { TxManager } from '@/base/contracts/tx-manager'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import {
  AgendaItem,
  USUAL_AGENDA_ITEMS,
} from '@/domain/assembly/agenda-item'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { randomUUID } from 'node:crypto'
import { MAX_AGENDA_ITEMS, requireEditableAgenda } from './agenda.schema'
import type { AddUsualAgendaItemsCommand } from './add-usual-agenda-items.command'

const key = (title: string) =>
  title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

/**
 * F2-05: puts the usual items (quorum, agenda approval, chair and
 * secretary, minutes committee) first, skipping those already present.
 */
@Injectable()
export class AddUsualAgendaItemsHandler
  implements RequestHandler<AddUsualAgendaItemsCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: AddUsualAgendaItemsCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await requireEditableAgenda(
      this.assemblyRepository,
      condominiumId,
      assemblyId,
    )
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const present = new Set(items.map((item) => key(item.title)))
    const missing = USUAL_AGENDA_ITEMS.filter(
      (usual) => !present.has(key(usual.title)),
    )
    if (missing.length === 0) throw AssemblyError.UsualItemsPresent()
    if (items.length + missing.length > MAX_AGENDA_ITEMS) {
      throw AssemblyError.AgendaTooLong(MAX_AGENDA_ITEMS)
    }

    // F3-08: they go first, but after any item already started (D-029).
    const started = items.filter((item) => item.isStarted).length
    const added = missing.map((usual, index) =>
      AgendaItem.create({
        ...usual,
        id: randomUUID(),
        assemblyId: assembly.id,
        position: started + index + 1,
      }),
    )
    items.forEach((item, index) => {
      const shift = index < started ? 0 : added.length
      item.moveTo(index + 1 + shift)
    })
    await this.txManager.run(async () => {
      await this.agendaRepository.savePositions(items)
      await this.agendaRepository.insertMany(added)
    })

    const count = added.length
    return {
      id: assembly.id,
      message: count === 1
        ? 'Se agregó 1 punto habitual.'
        : `Se agregaron ${count} puntos habituales.`,
    }
  }
}
