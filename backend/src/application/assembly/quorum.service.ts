import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { quorumOf, type Quorum } from '@/domain/assembly/quorum'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { DEFAULT_RULES } from '@/domain/condominium/condominium'

/** F3-04 (D-031): quorum of an assembly with the rules of its condominium. */
@Injectable()
export class QuorumService {
  constructor(
    private readonly rollRepository: AssemblyRollRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly condominiumRepository: CondominiumRepository,
  ) { }

  async of(assembly: Assembly): Promise<Quorum> {
    const roll = await this.rollRepository.listRoll(assembly.id)
    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    const rules = condominium?.rules() ?? DEFAULT_RULES
    return quorumOf(
      roll,
      attendees,
      rules.quorumPercent,
      assembly.isSecondCall,
    )
  }
}
