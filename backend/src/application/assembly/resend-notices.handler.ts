import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { ConvocationService } from './convocation.service'
import type { ResendNoticesCommand } from './resend-notices.command'

/** F2-06: sends again the notices that failed. */
@Injectable()
export class ResendNoticesHandler
  implements RequestHandler<ResendNoticesCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly convocationService: ConvocationService,
    private readonly documentRepository: AssemblyDocumentRepository,
  ) { }

  async handle(request: ResendNoticesCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/convocar')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status !== 'CONVENED') {
      throw AssemblyError.InvalidTransition(assembly.status, 'CONVENED')
    }

    const notices = await this.rollRepository.listNotices(assembly.id)
    const failed = notices.filter((notice) => notice.status === 'FAILED')
    if (failed.length === 0) throw AssemblyError.NoFailedNotices()

    const condominium = await this.condominiumRepository.findById(
      condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()
    const agenda = await this.agendaRepository.listByAssembly(assembly.id)
    const documents = await this.documentRepository.listByAssembly(assembly.id)
    // F4-05: a second call says again why it was convened.
    const firstCall = assembly.secondCallOf
      ? await this.assemblyRepository.findById(
        condominiumId,
        assembly.secondCallOf,
      )
      : null
    const resent = await this.convocationService.send({
      condominiumName: condominium.name,
      assembly,
      agenda,
      documents: documents.map((document) => document.title),
      recipients: failed.map(({ userId, fullName, email }) => ({
        userId,
        fullName,
        email,
      })),
      previous: new Map(failed.map((notice) => [notice.userId, notice])),
      firstCallAt: firstCall?.scheduledAt ?? null,
    })
    await this.rollRepository.saveNotices(resent)

    const sent = resent.filter((notice) => notice.status === 'SENT').length
    return {
      id: assembly.id,
      message: `Convocatoria reenviada a ${sent} de ${failed.length} ` +
        'propietarios.',
    }
  }
}
