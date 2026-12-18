import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import type { AgendaItem } from '@/domain/assembly/agenda-item'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import {
  canTransition,
  type Assembly,
  type AssemblyStatus,
} from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import {
  transitionEvent,
  type AssemblyEvent,
} from '@/domain/assembly/assembly-event'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { newAssemblyEvent, transitionAssemblySchema } from './assembly-conduct'
import type { TransitionAssemblyCommand } from './transition-assembly.command'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService } from './audit.service'
import { QuorumService } from './quorum.service'
import { VerificationService } from './verification.service'
import { VotingService } from './voting.service'
import { quorumSummary } from '@/domain/assembly/quorum'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { formatDate, formatTime } from './convocation-email'
import { SecondCallService, type SecondCall } from './second-call.service'

const MESSAGES: Record<string, string> = {
  REGISTRATION_OPENED: 'Registro de asistencia abierto.',
  STARTED: 'Asamblea iniciada.',
  SUSPENDED: 'Asamblea suspendida.',
  RESUMED: 'Asamblea reanudada.',
}

function finishedMessage(from: AssemblyStatus, call: SecondCall | null) {
  if (call) {
    const at = call.assembly.scheduledAt
    return (
      'Asamblea finalizada sin quórum. Segunda convocatoria: ' +
      `${formatDate(at)}, ${formatTime(at)}`
    )
  }
  return from === 'REGISTRATION'
    ? 'Asamblea finalizada sin quórum.'
    : 'Asamblea finalizada.'
}

/**
 * F3-08 (D-029): the day of the assembly. Opens the registration, starts,
 * suspends, resumes and finishes it, and logs each step. Finishing ends
 * the item in progress; the pending ones stay untreated.
 */
@Injectable()
export class TransitionAssemblyHandler
  implements RequestHandler<TransitionAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly txManager: TxManager,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly audit: AuditService,
    private readonly live: AssemblyLiveService,
    private readonly quorumService: QuorumService,
    private readonly verificationService: VerificationService,
    private readonly votingService: VotingService,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly secondCallService: SecondCallService,
  ) { }

  async handle(request: TransitionAssemblyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/conducir')
    const input = this.validator.parse(transitionAssemblySchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.id,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const from = assembly.status
    if (!canTransition(from, input.status)) {
      throw AssemblyError.InvalidTransition(from, input.status)
    }

    // F3-04 (D-031): the assembly deliberates only with quorum (art. 45).
    if (from === 'REGISTRATION' && input.status === 'IN_PROGRESS') {
      const quorum = await this.quorumService.of(assembly)
      if (!quorum.reached) throw AssemblyError.NoQuorum(quorumSummary(quorum))
    }

    const at = new Date()
    // F3-06/F3-09: suspending or finishing ends the open voting (and
    // counts it) and the open verification.
    if (input.status === 'SUSPENDED' || input.status === 'FINISHED') {
      const voting = await this.votingService.open(assembly)
      if (voting) {
        await this.votingService.close(
          assembly,
          voting,
          this.authService.currentUser(),
          at,
        )
      }
      const open = await this.verificationService.current(assembly, at)
      if (open) {
        await this.verificationService.close(
          assembly,
          open,
          at,
          this.authService.currentUser(),
        )
      }
    }
    const user = this.authService.currentUser()
    const events: AssemblyEvent[] = []
    let current: AgendaItem | undefined
    if (input.status === 'FINISHED') {
      const items = await this.agendaRepository.listByAssembly(assembly.id)
      current = items.find((item) => item.status === 'IN_PROGRESS')
      if (current) {
        current.finish(at)
        if (current.position === 1) assembly.lockAgenda(at)
        events.push(
          newAssemblyEvent(assembly.id, 'ITEM_FINISHED', user, at, current),
        )
      }
    }
    const type = transitionEvent(from, input.status)
    if (type) events.push(newAssemblyEvent(assembly.id, type, user, at))
    const secondCall =
      from === 'REGISTRATION' && input.status === 'FINISHED'
        ? await this.prepareSecondCall(condominiumId, assembly, at)
        : null
    assembly.transitionTo(input.status, at)

    await this.txManager.run(async () => {
      await this.assemblyRepository.update(assembly)
      if (current) await this.agendaRepository.update(current)
      await this.audit.events(events)
      if (secondCall) await this.secondCallService.save(secondCall.call)
    })
    this.live.notify(assembly.id, 'assembly')
    if (secondCall) {
      await this.secondCallService.announce(
        secondCall.call,
        assembly,
        secondCall.name,
      )
    }

    const message =
      input.status === 'FINISHED'
        ? finishedMessage(from, secondCall?.call ?? null)
        : MESSAGES[type ?? ''] ?? 'Estado actualizado.'
    return { id: assembly.id, message }
  }

  /**
   * F4-05 (D-043): closing the registration without quorum convenes the
   * second call (art. 41). A second call has none of its own.
   */
  private async prepareSecondCall(
    condominiumId: string,
    assembly: Assembly,
    at: Date,
  ) {
    if (assembly.isSecondCall) return null
    const quorum = await this.quorumService.of(assembly)
    if (quorum.reached) return null
    const existing = await this.assemblyRepository.findSecondCall(
      condominiumId,
      assembly.id,
    )
    if (existing) return null
    const condominium = await this.condominiumRepository.findById(
      condominiumId,
    )
    if (!condominium) return null
    const call = await this.secondCallService.prepare(
      assembly,
      condominium,
      at,
    )
    return { call, name: condominium.name }
  }
}
