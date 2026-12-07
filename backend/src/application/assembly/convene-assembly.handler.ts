import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { Injectable } from '@/base/util/injectable'
import { canTransition } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { ConveneAssemblyCommand } from './convene-assembly.command'

/**
 * F2-02: Borrador -> Convocada. The frozen roll (F2-09), the e-mail with
 * proof of delivery and the legal notice period (F2-06) hook in here.
 */
@Injectable()
export class ConveneAssemblyHandler
  implements RequestHandler<ConveneAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async handle(request: ConveneAssemblyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/convocar')
    const id = this.validator.parse(uuidCheck(), request.id)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (!canTransition(assembly.status, 'CONVENED')) {
      throw AssemblyError.InvalidTransition(assembly.status, 'CONVENED')
    }

    const now = new Date()
    if (assembly.scheduledAt.getTime() <= now.getTime()) {
      throw AssemblyError.DateInPast()
    }

    assembly.transitionTo('CONVENED', now)
    await this.assemblyRepository.update(assembly)

    return { id: assembly.id, message: 'Asamblea convocada.' }
  }
}
