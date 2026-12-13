import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { AgendaResult, GetAgendaQuery } from './get-agenda.query'

/** F2-03: agenda of an assembly, in order. */
@Injectable()
export class GetAgendaHandler
  implements RequestHandler<GetAgendaQuery, AgendaResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly condominiumRepository: CondominiumRepository,
  ) { }

  async handle(request: GetAgendaQuery): Promise<AgendaResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    const condominium = await this.condominiumRepository.findById(
      condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()

    const items = await this.agendaRepository.listByAssembly(assembly.id)
    return {
      assemblyId: assembly.id,
      editable: assembly.agendaEditable,
      qualifiedMajorityPercent: condominium.rules().qualifiedMajorityPercent,
      items: items.map((item) => {
        const result = item.toResult()
        return {
          id: result.id,
          position: result.position,
          title: result.title,
          description: result.description,
          vote: result.vote,
          options: result.options,
          status: result.status,
          startedAt: result.startedAt,
          finishedAt: result.finishedAt,
        }
      }),
    }
  }
}
