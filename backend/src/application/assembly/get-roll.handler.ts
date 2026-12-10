import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import type { GetRollQuery, RollResult } from './get-roll.query'

/** F2-09: roll frozen when the assembly was convened. */
@Injectable()
export class GetRollHandler
  implements RequestHandler<GetRollQuery, RollResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
  ) { }

  async handle(request: GetRollQuery): Promise<RollResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()

    const units = await this.rollRepository.listRoll(assembly.id)
    return {
      assemblyId: assembly.id,
      frozenAt: assembly.isDraft ? null : assembly.convenedAt,
      totalCoefficient: totalCoefficient(units),
      totalUnits: units.length,
      unitsWithoutOwner: units.filter((u) => u.owners.length === 0).length,
      units,
    }
  }
}
