import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { GetQuorumQuery, QuorumResult } from './get-quorum.query'
import { QuorumService } from './quorum.service'
import { VerificationService } from './verification.service'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { VerificationRepository } from '@/domain/assembly/verification-repository'

/** F3-04 (D-031): quorum in the room right now. */
@Injectable()
export class GetQuorumHandler
  implements RequestHandler<GetQuorumQuery, QuorumResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly quorumService: QuorumService,
    private readonly verificationService: VerificationService,
    private readonly verificationRepository: VerificationRepository,
    private readonly votingRepository: VotingRepository,
  ) { }

  async handle(request: GetQuorumQuery): Promise<QuorumResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()

    // Closes a verification whose time ended (F3-06).
    const verifications = await this.verificationService.list(assembly)
    const confirmations =
      await this.verificationRepository.countConfirmations(assembly.id)
    const quorum = await this.quorumService.of(assembly)
    const events = await this.eventRepository.listByAssembly(assembly.id)
    return {
      assemblyId: assembly.id,
      status: assembly.status,
      ...quorum,
      version: [
        assembly.status,
        events.length,
        quorum.attendees,
        quorum.left,
        quorum.absent,
        quorum.presentCoefficient,
        verifications.length,
        verifications.filter((v) => v.closedAt !== null).length,
        confirmations,
        await this.votingRepository.countBallots(assembly.id),
      ].join(':'),
    }
  }
}
