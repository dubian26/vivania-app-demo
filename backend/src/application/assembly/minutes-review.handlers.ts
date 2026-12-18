import { FileStorage } from '@/base/contracts/file-storage'
import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { UploadService } from '@/application/upload/upload.service'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import type { Attendee } from '@/domain/assembly/desk'
import { MinutesError } from '@/domain/assembly/minutes-error'
import {
  canApproveOnline,
  emptyReview,
  pendingSigners,
  SIGNER_ROLE_LABELS,
  signerOf,
  sortSigners,
  type MinutesReview,
  type MinutesSigner,
  type SignerRole,
} from '@/domain/assembly/minutes-review'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { UserRepository } from '@/domain/user/user-repository'
import { EmailService } from '@/base/contracts/email-service'
import { AuditService, userActor } from './audit.service'
import type { FileResult } from './file-result'
import { minutesReviewEmail } from './minutes-email'
import type {
  ApproveMyMinutesCommand,
  GetMinutesReviewQuery,
  GetMyMinutesFileQuery,
  GetSignedMinutesQuery,
  MinutesReviewResult,
  SaveMinutesReviewCommand,
  SignedMinutesCommand,
  SubmitMinutesCommand,
} from './minutes-review.commands'
import {
  saveMinutesReviewSchema,
  signedMinutesSchema,
} from './minutes-review.schema'
import { MinutesService } from './minutes.service'
import { loadMyAssembly } from './my-assembly-access'

/** The administration works on the minutes once the assembly finished. */
@Injectable()
export class MinutesAccess {
  constructor(
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async load(assemblyId: string): Promise<Assembly> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acta')
    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status !== 'FINISHED') throw AssemblyError.NotFinished()
    return assembly
  }
}

const signerFrom = (
  attendee: Attendee,
  role: SignerRole,
  position: number,
): MinutesSigner => ({
  attendeeId: attendee.id,
  role,
  position,
  fullName: attendee.fullName,
  userId: attendee.userId,
  approvedAt: null,
})

/** F4-02 (D-041): what the administration sees of the minutes. */
@Injectable()
export class GetMinutesReviewHandler
  implements RequestHandler<GetMinutesReviewQuery, MinutesReviewResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: MinutesAccess,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: GetMinutesReviewQuery): Promise<MinutesReviewResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.access.load(id)
    const review =
      (await this.reviewRepository.find(assembly.id)) ??
      emptyReview(assembly.id, this.authService.currentUser().id, new Date())
    const attendees = await this.attendeeRepository.listByAssembly(id)
    const agenda = await this.agendaRepository.listByAssembly(id)
    return {
      assemblyId: assembly.id,
      status: review.status,
      observations: review.observations,
      summaries: review.summaries,
      signers: review.signers.map((signer) => ({
        attendeeId: signer.attendeeId,
        role: signer.role,
        fullName: signer.fullName,
        hasAccount: signer.userId !== null,
        approvedAt: signer.approvedAt,
      })),
      attendees: attendees
        .map((attendee) => ({
          id: attendee.id,
          fullName: attendee.fullName,
          hasAccount: attendee.userId !== null,
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es')),
      items: agenda.map((item) => ({
        id: item.id,
        position: item.position,
        title: item.title,
        treated: item.status !== 'PENDING',
      })),
      onlineApproval: canApproveOnline(review),
      submittedAt: review.submittedAt,
      approvedAt: review.approvedAt,
      approvedVia: review.approvedVia,
      pdfHash: review.pdfHash,
      signedFileName: review.signedFileName,
    }
  }
}

/**
 * F4-02: signers and texts of the minutes, editable until approved. A
 * change during the review asks the signers to approve again.
 */
@Injectable()
export class SaveMinutesReviewHandler
  implements RequestHandler<SaveMinutesReviewCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: MinutesAccess,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async handle(request: SaveMinutesReviewCommand): Promise<IdResult> {
    const input = this.validator.parse(saveMinutesReviewSchema, request.input)
    const assembly = await this.access.load(input.assemblyId)
    const user = this.authService.currentUser()
    const now = new Date()
    const review =
      (await this.reviewRepository.find(assembly.id)) ??
      emptyReview(assembly.id, user.id, now)
    if (review.status === 'APPROVED') throw MinutesError.Approved()

    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    const byId = new Map(attendees.map((attendee) => [attendee.id, attendee]))
    const chosen: [string, SignerRole][] = [
      ...(input.presidentId
        ? [[input.presidentId, 'PRESIDENT'] as [string, SignerRole]]
        : []),
      ...(input.secretaryId
        ? [[input.secretaryId, 'SECRETARY'] as [string, SignerRole]]
        : []),
      ...input.commissionIds.map(
        (id): [string, SignerRole] => [id, 'COMMISSION'],
      ),
    ]
    const ids = chosen.map(([id]) => id)
    if (new Set(ids).size !== ids.length) throw MinutesError.SignerRepeated()
    const signers = chosen.map(([id, role], index) => {
      const attendee = byId.get(id)
      if (!attendee) throw MinutesError.SignerNotAttendee()
      return signerFrom(attendee, role, index)
    })
    const inReview = review.status === 'IN_REVIEW'
    if (inReview && (!input.presidentId || !input.secretaryId)) {
      throw MinutesError.SignersMissing()
    }

    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const itemIds = new Set(items.map((item) => item.id))
    const summaries: Record<string, string> = {}
    for (const [itemId, summary] of Object.entries(input.summaries)) {
      if (!itemIds.has(itemId)) throw MinutesError.ItemNotExists()
      if (summary) summaries[itemId] = summary
    }

    const hadApprovals = review.signers.some((s) => s.approvedAt !== null)
    await this.reviewRepository.save({
      ...review,
      summaries,
      observations: input.observations || null,
      signers: sortSigners(signers),
      updatedBy: user.id,
      updatedAt: now,
    })
    const message =
      inReview && hadApprovals
        ? 'Acta guardada. Los firmantes deben aprobarla de nuevo.'
        : 'Acta guardada.'
    return { id: assembly.id, message }
  }
}

/** F4-02: sends the minutes to the signers, who approve them online. */
@Injectable()
export class SubmitMinutesHandler
  implements RequestHandler<SubmitMinutesCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: MinutesAccess,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly userRepository: UserRepository,
    private readonly emailService: EmailService,
    private readonly txManager: TxManager,
    private readonly auditService: AuditService,
  ) { }

  async handle(request: SubmitMinutesCommand): Promise<IdResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.access.load(id)
    const review = await this.reviewRepository.find(assembly.id)
    if (review?.status === 'APPROVED') throw MinutesError.Approved()
    if (review?.status === 'IN_REVIEW') throw MinutesError.NotInReview()
    if (
      !review ||
      !signerOf(review, 'PRESIDENT') ||
      !signerOf(review, 'SECRETARY')
    ) {
      throw MinutesError.SignersMissing()
    }

    const user = this.authService.currentUser()
    const at = new Date()
    await this.txManager.run(async () => {
      await this.reviewRepository.save({
        ...review,
        status: 'IN_REVIEW',
        submittedAt: at,
      })
      await this.auditService.record({
        assemblyId: assembly.id,
        kind: 'MINUTES_SUBMITTED',
        at,
        actor: userActor(user),
        detail: {
          signers: review.signers.map((signer) => ({
            role: signer.role,
            name: signer.fullName,
          })),
        },
      })
    })
    await this.notifySigners(assembly, review)
    const message = canApproveOnline(review)
      ? 'Acta enviada a los firmantes.'
      : 'Acta enviada. Algún firmante no tiene cuenta: sube el acta firmada.'
    return { id: assembly.id, message }
  }

  private async notifySigners(assembly: Assembly, review: MinutesReview) {
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    const url = new URL(
      `/mis-asambleas/${assembly.id}`,
      process.env.FRONTEND_URL || 'http://localhost:5173',
    ).toString()
    for (const signer of review.signers) {
      if (!signer.userId) continue
      const user = await this.userRepository.findById(signer.userId)
      if (!user) continue
      const email = minutesReviewEmail(
        condominium?.name ?? '',
        assembly,
        signer.fullName,
        SIGNER_ROLE_LABELS[signer.role],
        url,
      )
      await this.emailService
        .send(user.email, email.subject, email.html)
        .catch(() => null)
    }
  }
}

/**
 * F4-02: the minutes signed on paper (for a signer without an account,
 * or by choice) approve them and are kept with the frozen PDF.
 */
@Injectable()
export class SignedMinutesHandler
  implements RequestHandler<SignedMinutesCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: MinutesAccess,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly uploadService: UploadService,
    private readonly minutesService: MinutesService,
  ) { }

  async handle(request: SignedMinutesCommand): Promise<IdResult> {
    const input = this.validator.parse(signedMinutesSchema, request.input)
    const assembly = await this.access.load(input.assemblyId)
    const review = await this.reviewRepository.find(assembly.id)
    if (review?.status === 'APPROVED') throw MinutesError.Approved()
    if (review?.status !== 'IN_REVIEW') throw MinutesError.NotInReview()

    const file = await this.uploadService.take(input.uploadKey)
    await this.minutesService.freeze(assembly, review, {
      via: 'SIGNED',
      actor: userActor(this.authService.currentUser()),
      signed: {
        key: file.storageKey,
        fileName: file.fileName,
        contentType: file.contentType,
      },
    })
    return { id: assembly.id, message: 'Acta aprobada y publicada.' }
  }
}

/** F4-02: the scan of the minutes signed on paper. */
@Injectable()
export class GetSignedMinutesHandler
  implements RequestHandler<GetSignedMinutesQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly access: MinutesAccess,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly fileStorage: FileStorage,
  ) { }

  async handle(request: GetSignedMinutesQuery): Promise<FileResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.access.load(id)
    const review = await this.reviewRepository.find(assembly.id)
    if (!review?.signedKey) throw MinutesError.FileMissing()
    const stored = await this.fileStorage.get(review.signedKey)
    if (!stored) throw MinutesError.FileMissing()
    return {
      fileName: review.signedFileName ?? 'Acta firmada',
      contentType: review.signedContentType ?? stored.contentType,
      data: stored.data,
    }
  }
}

interface MyDeps {
  authService: AuthService
  assemblyRepository: AssemblyRepository
  rollRepository: AssemblyRollRepository
  proxyRepository: AssemblyProxyRepository
}

/**
 * F4-02: a signer approves the minutes from "Mis asambleas". The last
 * approval freezes and publishes them.
 */
@Injectable()
export class ApproveMyMinutesHandler
  implements RequestHandler<ApproveMyMinutesCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly txManager: TxManager,
    private readonly auditService: AuditService,
    private readonly minutesService: MinutesService,
  ) { }

  private get deps(): MyDeps {
    return {
      authService: this.authService,
      assemblyRepository: this.assemblyRepository,
      rollRepository: this.rollRepository,
      proxyRepository: this.proxyRepository,
    }
  }

  async handle(request: ApproveMyMinutesCommand): Promise<IdResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const { assembly } = await loadMyAssembly(this.deps, id)
    const user = this.authService.currentUser()
    const review = await this.reviewRepository.find(assembly.id)
    if (review?.status === 'APPROVED') throw MinutesError.Approved()
    if (review?.status !== 'IN_REVIEW') throw MinutesError.NotInReview()
    const signer = review.signers.find((s) => s.userId === user.id)
    if (!signer) throw MinutesError.NotSigner()

    const at = new Date()
    await this.txManager.run(async () => {
      const done = await this.reviewRepository.approveSigner(
        assembly.id,
        signer.attendeeId,
        at,
      )
      if (!done) throw MinutesError.AlreadyApproved()
      await this.auditService.record({
        assemblyId: assembly.id,
        kind: 'MINUTES_SIGNER_APPROVED',
        at,
        actor: userActor(user),
        detail: { role: signer.role },
      })
    })

    const current = await this.reviewRepository.find(assembly.id)
    const complete =
      current?.status === 'IN_REVIEW' &&
      canApproveOnline(current) &&
      pendingSigners(current).length === 0
    if (!complete) return { id: assembly.id, message: 'Aprobaste el acta.' }
    await this.minutesService.freeze(assembly, current, {
      via: 'ONLINE',
      actor: userActor(user),
    })
    return {
      id: assembly.id,
      message: 'Aprobaste el acta. Quedó aprobada y publicada.',
    }
  }
}

/**
 * F4-03: the approved minutes for owners and holders; the draft too for
 * a signer while it is in review.
 */
@Injectable()
export class GetMyMinutesFileHandler
  implements RequestHandler<GetMyMinutesFileQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly minutesService: MinutesService,
  ) { }

  private get deps(): MyDeps {
    return {
      authService: this.authService,
      assemblyRepository: this.assemblyRepository,
      rollRepository: this.rollRepository,
      proxyRepository: this.proxyRepository,
    }
  }

  async handle(request: GetMyMinutesFileQuery): Promise<FileResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const { assembly } = await loadMyAssembly(this.deps, id)
    const user = this.authService.currentUser()
    const review = await this.reviewRepository.find(assembly.id)
    const isSigner =
      review?.status === 'IN_REVIEW' &&
      review.signers.some((signer) => signer.userId === user.id)
    if (review?.status !== 'APPROVED' && !isSigner) {
      throw MinutesError.NotPublished()
    }
    return this.minutesService.pdf(assembly)
  }
}
