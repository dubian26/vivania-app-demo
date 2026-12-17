import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { verifyAudit } from '@/domain/assembly/audit'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import { unitLabel } from '@/domain/assembly/desk'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import type { Voting } from '@/domain/assembly/voting'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { FileResult } from './file-result'
import type { GetAssemblyMinutesQuery } from './get-assembly-minutes.query'
import {
  MinutesRenderer,
  type MinutesData,
  type MinutesVoting,
} from './minutes'

const toMinutesVoting = (voting: Voting): MinutesVoting => {
  const result = voting.result
  return {
    question: voting.question,
    majority: voting.majority,
    options: voting.options,
    basis: voting.basis,
    planned: voting.planned,
    openedAt: voting.openedAt,
    closedAt: voting.closedAt,
    voters: result?.voters ?? 0,
    yes: result?.yes ?? 0,
    no: result?.no ?? 0,
    abstain: result?.abstain ?? 0,
    optionWeights: result?.options ?? [],
    winner: result?.winner ?? null,
    base: result?.base ?? 0,
    required: result?.required ?? 0,
    requiredPercent: result?.requiredPercent ?? 0,
    approved: result?.approved ?? false,
    noQuorum: result?.noQuorum ?? false,
  }
}

const fileDate = (at: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(at)

/**
 * F4-01/F4-07 (D-040): draft of the minutes, rebuilt from the records of
 * the day each time it is asked for, until it is approved (tanda 3).
 */
@Injectable()
export class GetAssemblyMinutesHandler
  implements RequestHandler<GetAssemblyMinutesQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly votingRepository: VotingRepository,
    private readonly verificationRepository: VerificationRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly auditRepository: AuditRepository,
    private readonly renderer: MinutesRenderer,
  ) { }

  async handle(request: GetAssemblyMinutesQuery): Promise<FileResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status !== 'FINISHED') throw AssemblyError.NotFinished()

    const data = await this.gather(assembly)
    const day = fileDate(assembly.scheduledAt)
    return {
      fileName: `Acta ${data.condominium.name} ${day}.pdf`,
      contentType: 'application/pdf',
      data: await this.renderer.render(data),
    }
  }

  private async gather(assembly: Assembly): Promise<MinutesData> {
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    if (!condominium) throw AssemblyError.NotExists()
    const [roll, notices, attendees, moves, agenda] = await Promise.all([
      this.rollRepository.listRoll(assembly.id),
      this.rollRepository.listNotices(assembly.id),
      this.attendeeRepository.listByAssembly(assembly.id),
      this.attendeeRepository.listMoves(assembly.id),
      this.agendaRepository.listByAssembly(assembly.id),
    ])
    const [votings, verifications, events, audit] = await Promise.all([
      this.votingRepository.listByAssembly(assembly.id),
      this.verificationRepository.listByAssembly(assembly.id),
      this.eventRepository.listByAssembly(assembly.id),
      this.auditRepository.listByAssembly(assembly.id),
    ])
    const names = new Map(attendees.map((a) => [a.id, a.fullName]))
    const owners = new Set(
      roll.flatMap((unit) => unit.owners.map((owner) => owner.userId)),
    )
    const rules = condominium.rules()
    const info = condominium.toResult()
    const byTime = <T extends { at: Date }>(list: T[]) =>
      [...list].sort((a, b) => a.at.getTime() - b.at.getTime())
    return {
      condominium: {
        name: info.name,
        taxId: info.taxId,
        address: info.address,
        city: info.city,
      },
      assembly: {
        type: assembly.type,
        location: assembly.location,
        scheduledAt: assembly.scheduledAt,
        convenedAt: assembly.convenedAt,
        startedAt: assembly.startedAt,
        finishedAt: assembly.finishedAt,
      },
      rules: {
        quorumPercent: rules.quorumPercent,
        qualifiedMajorityPercent: rules.qualifiedMajorityPercent,
        votingBasis: rules.votingBasis,
      },
      roll: {
        units: roll.length,
        coefficient: totalCoefficient(roll),
        owners: owners.size,
      },
      notices: {
        sent: notices.filter((n) => n.status === 'SENT').length,
        failed: notices.filter((n) => n.status === 'FAILED').length,
      },
      attendees: [...attendees]
        .sort((a, b) => a.registeredAt.getTime() - b.registeredAt.getTime())
        .map((attendee) => ({
          id: attendee.id,
          fullName: attendee.fullName,
          document: attendee.document,
          method: attendee.method,
          registeredAt: attendee.registeredAt,
          units: attendee.units.map((unit) => ({
            label: unitLabel(unit),
            coefficient: unit.coefficient,
            grantorName: unit.grantorName,
          })),
        })),
      moves: byTime(moves).map((move) => ({
        attendeeId: move.attendeeId,
        attendeeName: names.get(move.attendeeId) ?? move.byName,
        kind: move.kind,
        at: move.at,
        selfService: move.selfService,
      })),
      agenda: agenda.map((item) => {
        const props = item.toResult()
        return {
          position: props.position,
          title: props.title,
          description: props.description,
          status: props.status,
          startedAt: props.startedAt,
          finishedAt: props.finishedAt,
          votings: votings
            .filter((voting) => voting.itemId === item.id)
            .sort((a, b) => a.openedAt.getTime() - b.openedAt.getTime())
            .map(toMinutesVoting),
        }
      }),
      verifications: [...verifications]
        .sort((a, b) => a.number - b.number)
        .map((v) => ({
          number: v.number,
          openedAt: v.openedAt,
          closedAt: v.closedAt,
          confirmed: v.result?.confirmed ?? 0,
          absent: v.result?.absent ?? 0,
          presentPercent: v.result?.presentPercent ?? 0,
          reached: v.result?.reached ?? false,
        })),
      pauses: byTime(
        events.filter(
          (event) => event.type === 'SUSPENDED' || event.type === 'RESUMED',
        ),
      ).map((event) => ({
        kind: event.type as 'SUSPENDED' | 'RESUMED',
        at: event.at,
        byName: event.userName,
      })),
      seal: {
        entries: audit.length,
        lastHash: audit.at(-1)?.hash ?? null,
        intact: verifyAudit(assembly.id, audit).ok,
      },
      generatedAt: new Date(),
    }
  }
}
