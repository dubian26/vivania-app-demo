import type { UserInfo } from '@/base/models/user-info'
import { Injectable } from '@/base/util/injectable'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { tally, weightOf, type Voting } from '@/domain/assembly/voting'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { DEFAULT_RULES } from '@/domain/condominium/condominium'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { newAssemblyEvent } from './assembly-conduct'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService } from './audit.service'
import { QuorumService } from './quorum.service'
import { VerificationService } from './verification.service'

/**
 * F3-09 (D-033): closing a voting. Its presence check closes first, so
 * whoever did not confirm is absent; then the ballots are counted
 * against the majority of the item and the result is stored. Without
 * quorum at that moment the result has no effect (D-035).
 */
@Injectable()
export class VotingService {
  constructor(
    private readonly votingRepository: VotingRepository,
    private readonly verificationService: VerificationService,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly audit: AuditService,
    private readonly live: AssemblyLiveService,
    private readonly quorumService: QuorumService,
  ) { }

  async open(assembly: Assembly): Promise<Voting | null> {
    const list = await this.votingRepository.listByAssembly(assembly.id)
    return list.find((voting) => voting.closedAt === null) ?? null
  }

  async close(
    assembly: Assembly,
    voting: Voting,
    user: UserInfo,
    at = new Date(),
  ): Promise<boolean> {
    const name = `${user.firstName} ${user.lastName}`.trim()
    const claimed = await this.votingRepository.close(voting.id, at, name)
    if (!claimed) return false
    const check = await this.verificationService.current(assembly, at)
    if (check && check.id === voting.verificationId) {
      await this.verificationService.close(assembly, check, at, user)
    }
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    const rules = condominium?.rules() ?? DEFAULT_RULES
    const roll = await this.rollRepository.listRoll(assembly.id)
    // D-035: once its check closed, who did not confirm is absent.
    const quorum = await this.quorumService.of(assembly)
    const result = tally({
      majority: voting.majority,
      options: voting.options,
      quorumReached: quorum.reached,
      basis: voting.basis,
      ballots: await this.votingRepository.listBallots(voting.id),
      votes: voting.secret
        ? await this.votingRepository.listSecretVotes(voting.id)
        : undefined,
      attendees: await this.attendeeRepository.listByAssembly(assembly.id),
      rollWeight: weightOf(voting.basis, roll),
      qualifiedPercent: rules.qualifiedMajorityPercent,
    })
    await this.votingRepository.saveResult(voting.id, result)
    const item = await this.agendaRepository.findById(
      assembly.id,
      voting.itemId,
    )
    await this.audit.events(
      [
        newAssemblyEvent(
          assembly.id,
          'VOTING_CLOSED',
          user,
          at,
          item ?? undefined,
        ),
      ],
      [{ votingId: voting.id, question: voting.question, ...result }],
    )
    this.live.notify(assembly.id, 'voting')
    return true
  }
}
