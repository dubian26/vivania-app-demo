import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import {
  absentees,
  isOpen,
  type Verification,
} from '@/domain/assembly/verification'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { AssemblyLiveService } from './assembly-live.service'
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

  async close(assembly: Assembly, verification: Verification, at: Date) {
    const claimed = await this.verificationRepository.close(
      verification.id,
      at,
    )
    if (!claimed) return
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
    await this.verificationRepository.saveResult(verification.id, {
      presentCoefficient: quorum.presentCoefficient,
      presentPercent: quorum.presentPercent,
      requiredPercent: quorum.requiredPercent,
      reached: quorum.reached,
      confirmed: confirmed.size,
      absent: absent.length,
    })
    this.live.notify(assembly.id)
  }
}
