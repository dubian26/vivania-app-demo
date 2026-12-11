import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { Injectable } from '@/base/util/injectable'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { canTransition } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import {
  lastDayToConvene,
  noticeDaysUntil,
  rollRecipients,
  type RollUnit,
} from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { randomUUID } from 'node:crypto'
import type { ConveneAssemblyCommand } from './convene-assembly.command'
import { ConvocationService } from './convocation.service'

/**
 * F2-02/F2-06/F2-09: Borrador -> Convocada. Checks the notice period of
 * the rules, freezes the roll and e-mails each owner, keeping the proof
 * of every message (D-025).
 */
@Injectable()
export class ConveneAssemblyHandler
  implements RequestHandler<ConveneAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly unitRepository: UnitRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly convocationService: ConvocationService,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: ConveneAssemblyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/convocar')
    const id = this.validator.parse(uuidCheck(), request.id)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (!canTransition(assembly.status, 'CONVENED')) {
      throw AssemblyError.InvalidTransition(assembly.status, 'CONVENED')
    }

    const now = new Date()
    if (assembly.scheduledAt.getTime() <= now.getTime()) {
      throw AssemblyError.DateInPast()
    }

    const condominium = await this.condominiumRepository.findById(
      condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()
    const rules = condominium.rules()
    const required =
      assembly.type === 'ORDINARY'
        ? rules.ordinaryNoticeDays
        : rules.extraordinaryNoticeDays
    if (noticeDaysUntil(assembly.scheduledAt, now) < required) {
      const lastDay = lastDayToConvene(assembly.scheduledAt, required)
      throw AssemblyError.NoticeTooShort(required, lastDay)
    }

    const sources = await this.unitRepository.listRollSources(condominiumId)
    if (sources.length === 0) throw AssemblyError.EmptyRoll()
    const pending = sources.filter((unit) => unit.coefficient === 0)
    if (pending.length > 0) {
      throw AssemblyError.PendingCoefficients(pending.length)
    }

    const roll: RollUnit[] = sources.map((source) => ({
      ...source,
      id: randomUUID(),
      assemblyId: assembly.id,
    }))
    assembly.transitionTo('CONVENED', now)
    await this.txManager.run(async () => {
      await this.assemblyRepository.update(assembly)
      await this.rollRepository.insertRoll(roll)
    })

    // Sent after the commit: a failed e-mail does not undo the convening;
    // it stays as FAILED and can be sent again.
    const recipients = rollRecipients(roll)
    const agenda = await this.agendaRepository.listByAssembly(assembly.id)
    const documents = await this.documentRepository.listByAssembly(assembly.id)
    const notices = await this.convocationService.send({
      condominiumName: condominium.name,
      assembly,
      agenda,
      documents: documents.map((document) => document.title),
      recipients,
    })
    await this.rollRepository.saveNotices(notices)

    const sent = notices.filter((notice) => notice.status === 'SENT').length
    return {
      id: assembly.id,
      message:
        `Asamblea convocada. Convocatoria enviada a ${sent} de ` +
        `${recipients.length} propietarios.`,
    }
  }
}
