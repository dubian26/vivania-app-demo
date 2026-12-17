import { TxManager } from '@/base/contracts/tx-manager'
import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import {
  absentees,
  isOpen,
  VERIFICATION_MS,
  type Verification,
} from '@/domain/assembly/verification'
import { VerificationError } from '@/domain/assembly/verification-error'
import type { UserInfo } from '@/base/models/user-info'
import { randomBytes, randomUUID } from 'node:crypto'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService, userActor } from './audit.service'
import { QuorumService } from './quorum.service'

/**
 * F3-06/F3-07/F3-14 (D-032): the open verification of an assembly and
 * its closing. A verification closes when its 2 minutes end (on the next
 * read) or when the moderator closes it; whoever did not confirm becomes
 * absent and the confirmed quorum is stored.
 */
@Injectable()
export class VerificationService {
  constructor(
    private readonly verificationRepository: VerificationRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly quorumService: QuorumService,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  /** All verifications, closing the one whose time ended. */
  async list(assembly: Assembly, now = new Date()): Promise<Verification[]> {
    const list = await this.verificationRepository.listByAssembly(assembly.id)
    const expired = list.find(
      (v) => v.closedAt === null && !isOpen(v, now),
    )
    if (!expired) return list
    await this.close(assembly, expired, expired.closesAt)
    return this.verificationRepository.listByAssembly(assembly.id)
  }

  /** The verification open right now, if any. */
  async current(assembly: Assembly, now = new Date()) {
    const list = await this.list(assembly, now)
    return list.find((v) => isOpen(v, now)) ?? null
  }

  /**
   * Opens a presence check (F3-06): by hand or with each voting (D-005).
   * Throws if one is already open.
   */
  async open(
    assembly: Assembly,
    user: UserInfo,
    now = new Date(),
  ): Promise<Verification> {
    if (assembly.status !== 'IN_PROGRESS') {
      throw VerificationError.NotInProgress()
    }
    const list = await this.list(assembly, now)
    if (list.some((v) => v.closedAt === null)) {
      throw VerificationError.AlreadyOpen()
    }
    const verification: Verification = {
      id: randomUUID(),
      assemblyId: assembly.id,
      number: list.length + 1,
      secret: randomBytes(32).toString('hex'),
      openedBy: user.id,
      openedByName: `${user.firstName} ${user.lastName}`.trim(),
      openedAt: now,
      closesAt: new Date(now.getTime() + VERIFICATION_MS),
      closedAt: null,
      result: null,
    }
    await this.txManager.run(async () => {
      await this.verificationRepository.insert(verification)
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'VERIFICATION_OPENED',
        at: now,
        actor: userActor(user),
        detail: {
          verificationId: verification.id,
          number: verification.number,
          closesAt: verification.closesAt.toISOString(),
        },
      })
    })
    this.live.notify(assembly.id, 'presence')
    return verification
  }

  /**
   * Closes it and stores its result. `by` is who closed it; null when its
   * 2 minutes ran out (the system).
   */
  async close(
    assembly: Assembly,
    verification: Verification,
    at: Date,
    by: UserInfo | null = null,
  ) {
    const closed = await this.txManager.run(() =>
      this.closeAndRecord(assembly, verification, at, by),
    )
    if (closed) this.live.notify(assembly.id, 'presence')
  }

  private async closeAndRecord(
    assembly: Assembly,
    verification: Verification,
    at: Date,
    by: UserInfo | null,
  ): Promise<boolean> {
    const claimed = await this.verificationRepository.close(
      verification.id,
      at,
    )
    if (!claimed) return false
    const confirmed = await this.verificationRepository.confirmedIds(
      verification.id,
    )
    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    const absent = absentees(attendees, confirmed, verification.openedAt)
    await this.attendeeRepository.setAbsent(
      absent.map((attendee) => attendee.id),
      at,
    )
    const quorum = await this.quorumService.of(assembly)
    const result = {
      presentCoefficient: quorum.presentCoefficient,
      presentPercent: quorum.presentPercent,
      requiredPercent: quorum.requiredPercent,
      reached: quorum.reached,
      confirmed: confirmed.size,
      absent: absent.length,
    }
    await this.verificationRepository.saveResult(verification.id, result)
    await this.audit.record({
      assemblyId: assembly.id,
      kind: 'VERIFICATION_CLOSED',
      at,
      actor: by ? userActor(by) : null,
      detail: {
        verificationId: verification.id,
        number: verification.number,
        ...result,
        absentNames: absent.map((attendee) => attendee.fullName),
      },
    })
    return true
  }
}
