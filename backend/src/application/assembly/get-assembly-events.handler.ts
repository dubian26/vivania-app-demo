import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type {
  AssemblyEventResult,
  GetAssemblyEventsQuery,
} from './get-assembly-events.query'

/** F3-08: log of the day of the assembly, oldest first. */
@Injectable()
export class GetAssemblyEventsHandler
  implements RequestHandler<GetAssemblyEventsQuery, AssemblyEventResult[]> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly eventRepository: AssemblyEventRepository,
  ) { }

  async handle(
    request: GetAssemblyEventsQuery,
  ): Promise<AssemblyEventResult[]> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    const events = await this.eventRepository.listByAssembly(assembly.id)
    return events.map((event) => ({
      id: event.id,
      type: event.type,
      itemId: event.itemId,
      itemTitle: event.itemTitle,
      userId: event.userId,
      userName: event.userName,
      at: event.at,
    }))
  }
}
