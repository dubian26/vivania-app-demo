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
  ) { }

  async handle(request: GetQuorumQuery): Promise<QuorumResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()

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
        quorum.presentCoefficient,
      ].join(':'),
    }
  }
}
