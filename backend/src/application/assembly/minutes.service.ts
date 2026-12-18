import { EmailService } from '@/base/contracts/email-service'
import { FileStorage } from '@/base/contracts/file-storage'
import { TxManager } from '@/base/contracts/tx-manager'
import { Injectable } from '@/base/util/injectable'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import type { Proposal } from '@/domain/assembly/proposal'
import { ProposalRepository } from '@/domain/assembly/proposal-repository'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import {
  rollRecipients,
  totalCoefficient,
} from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { verifyAudit } from '@/domain/assembly/audit'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import { unitLabel } from '@/domain/assembly/desk'
import { ownersOf } from '@/domain/assembly/quorum'
import {
  minutesPdfKey,
  type MinutesApproval,
  type MinutesReview,
} from '@/domain/assembly/minutes-review'
import { MinutesError } from '@/domain/assembly/minutes-error'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import type { Voting } from '@/domain/assembly/voting'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { createHash } from 'node:crypto'
import { AuditService, type AuditActor } from './audit.service'
import type { FileResult } from './file-result'
import {
  MinutesRenderer,
  type MinutesData,
  type MinutesVoting,
} from './minutes'
import { minutesPublishedEmail } from './minutes-email'

const toMinutesVoting = (
  voting: Voting,
  proposals: Proposal[],
): MinutesVoting => {
  const result = voting.result
  const proposal = proposals.find((p) => p.id === voting.proposalId)
  return {
    question: voting.question,
    majority: voting.majority,
    options: voting.options,
    basis: voting.basis,
    planned: voting.planned,
    secret: voting.secret,
    proposalNumber: proposal?.number ?? null,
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

/** Messages sent at the same time, so a big roll does not flood. */
const BATCH_SIZE = 5

/** What freezes the minutes: online approvals or the signed scan. */
export interface FreezeInput {
  via: MinutesApproval
  actor: AuditActor
  signed?: { key: string; fileName: string; contentType: string }
}

/**
 * F4-01/F4-07 (D-040) and F4-02/F4-03 (D-041): builds the minutes from
 * the records of the day. A draft is drawn on each request; once
 * approved, the PDF is stored with its SHA-256 and never drawn again.
 */
@Injectable()
export class MinutesService {
  constructor(
    private readonly condominiumRepository: CondominiumRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly votingRepository: VotingRepository,
    private readonly verificationRepository: VerificationRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly auditRepository: AuditRepository,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly renderer: MinutesRenderer,
    private readonly fileStorage: FileStorage,
    private readonly txManager: TxManager,
    private readonly auditService: AuditService,
    private readonly emailService: EmailService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly proposalRepository: ProposalRepository,
  ) { }

  fileName(assembly: Assembly, condominiumName: string) {
    return `Acta ${condominiumName} ${fileDate(assembly.scheduledAt)}.pdf`
  }

  /** The frozen PDF once approved, otherwise a fresh draft. */
  async pdf(assembly: Assembly): Promise<FileResult> {
    const review = await this.reviewRepository.find(assembly.id)
    if (review?.status === 'APPROVED' && review.pdfKey) {
      const stored = await this.fileStorage.get(review.pdfKey)
      if (!stored) throw MinutesError.FileMissing()
      const condominium = await this.condominiumRepository.findById(
        assembly.condominiumId,
      )
      return {
        fileName: this.fileName(assembly, condominium?.name ?? ''),
        contentType: 'application/pdf',
        data: stored.data,
      }
    }
    const data = await this.data(assembly, review)
    return {
      fileName: this.fileName(assembly, data.condominium.name),
      contentType: 'application/pdf',
      data: await this.renderer.render(data),
    }
  }

  /**
   * F4-02/F4-03: draws the approved minutes, stores them with their hash,
   * records it in the audit trail and mails the owners of the roll.
   */
  async freeze(
    assembly: Assembly,
    review: MinutesReview,
    input: FreezeInput,
  ): Promise<MinutesReview> {
    const at = new Date()
    const data = await this.data(assembly, review, { at, via: input.via })
    const pdf = await this.renderer.render(data)
    const hash = createHash('sha256').update(pdf).digest('hex')
    const key = minutesPdfKey(assembly.id)
    await this.fileStorage.put(key, pdf, 'application/pdf')
    const approved: MinutesReview = {
      ...review,
      status: 'APPROVED',
      approvedAt: at,
      approvedVia: input.via,
      pdfKey: key,
      pdfHash: hash,
      signedKey: input.signed?.key ?? null,
      signedFileName: input.signed?.fileName ?? null,
      signedContentType: input.signed?.contentType ?? null,
    }
    await this.txManager.run(async () => {
      const done = await this.reviewRepository.markApproved(approved)
      if (!done) throw MinutesError.NotInReview()
      await this.auditService.record({
        assemblyId: assembly.id,
        kind: 'MINUTES_APPROVED',
        at,
        actor: input.actor,
        detail: { via: input.via, hash },
      })
    })
    await this.publish(assembly, data.condominium.name)
    return approved
  }

  /** F4-03: tells each owner of the roll; the PDF is in Mis asambleas. */
  private async publish(assembly: Assembly, condominiumName: string) {
    const roll = await this.rollRepository.listRoll(assembly.id)
    const recipients = rollRecipients(roll)
    const url = new URL(
      `/mis-asambleas/${assembly.id}`,
      process.env.FRONTEND_URL || 'http://localhost:5173',
    ).toString()
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      await Promise.all(
        recipients.slice(i, i + BATCH_SIZE).map((owner) => {
          const email = minutesPublishedEmail(
            condominiumName,
            assembly,
            owner.fullName,
            url,
          )
          return this.emailService
            .send(owner.email, email.subject, email.html)
            .catch(() => null)
        }),
      )
    }
  }

  /** Everything the minutes say, read from the records of the day. */
  async data(
    assembly: Assembly,
    review: MinutesReview | null,
    approval: MinutesData['approval'] = null,
  ): Promise<MinutesData> {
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
    const [votings, verifications, events, audit, proposals] =
      await Promise.all([
        this.votingRepository.listByAssembly(assembly.id),
        this.verificationRepository.listByAssembly(assembly.id),
        this.eventRepository.listByAssembly(assembly.id),
        this.auditRepository.listByAssembly(assembly.id),
        this.proposalRepository.listByAssembly(assembly.id),
      ])
    // F4-05: a second call and the meeting it replaces name each other.
    const [firstCall, secondCall] = await Promise.all([
      assembly.secondCallOf
        ? this.assemblyRepository.findById(
          assembly.condominiumId,
          assembly.secondCallOf,
        )
        : null,
      this.assemblyRepository.findSecondCall(
        assembly.condominiumId,
        assembly.id,
      ),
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
        firstCallAt: firstCall?.scheduledAt ?? null,
        secondCallAt: secondCall?.scheduledAt ?? null,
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
          owners: ownersOf(attendee),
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
          summary: review?.summaries[props.id] ?? null,
          status: props.status,
          startedAt: props.startedAt,
          finishedAt: props.finishedAt,
          votings: votings
            .filter((voting) => voting.itemId === item.id)
            .sort((a, b) => a.openedAt.getTime() - b.openedAt.getTime())
            .map((voting) => toMinutesVoting(voting, proposals)),
          proposals: proposals
            .filter((proposal) => proposal.itemId === item.id)
            .map((proposal) => ({
              number: proposal.number,
              title: proposal.title,
              description: proposal.description,
              proposerName: proposal.proposerName,
              withdrawn: proposal.status === 'WITHDRAWN',
            })),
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
      signers: (review?.signers ?? []).map((signer) => ({
        role: signer.role,
        fullName: signer.fullName,
        approvedAt: signer.approvedAt,
      })),
      observations: review?.observations ?? null,
      approval,
      seal: {
        entries: audit.length,
        lastHash: audit.at(-1)?.hash ?? null,
        intact: verifyAudit(assembly.id, audit).ok,
      },
      generatedAt: new Date(),
    }
  }
}
