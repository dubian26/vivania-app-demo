import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { toScheduledAt } from './assembly.schema'
import type { UpdateAssemblyCommand } from './update-assembly.command'
import { updateAssemblySchema } from './update-assembly.schema'

/** Edits a draft; once convened the announced data no longer changes. */
@Injectable()
export class UpdateAssemblyHandler
  implements RequestHandler<UpdateAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async handle(request: UpdateAssemblyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const { id, ...input } = this.validator.parse(
      updateAssemblySchema,
      request.input,
    )

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (!assembly.isDraft) throw AssemblyError.NotDraft()

    const scheduledAt = toScheduledAt(input.date, input.time)
    if (scheduledAt.getTime() <= Date.now()) throw AssemblyError.DateInPast()

    assembly.update({
      type: input.type,
      scheduledAt,
      location: input.location,
    })
    await this.assemblyRepository.update(assembly)

    return { id: assembly.id, message: 'Asamblea actualizada con éxito.' }
  }
}
