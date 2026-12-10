import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import type { GetNoticesQuery, NoticesResult } from './get-notices.query'

/**
 * F2-06: proof of the notice sent to each owner. It shows e-mail
 * addresses, so it needs the convene permission.
 */
@Injectable()
export class GetNoticesHandler
  implements RequestHandler<GetNoticesQuery, NoticesResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
  ) { }

  async handle(request: GetNoticesQuery): Promise<NoticesResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/convocar')
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()

    const notices = await this.rollRepository.listNotices(assembly.id)
    return {
      assemblyId: assembly.id,
      sent: notices.filter((n) => n.status === 'SENT').length,
      failed: notices.filter((n) => n.status === 'FAILED').length,
      notices,
    }
  }
}
