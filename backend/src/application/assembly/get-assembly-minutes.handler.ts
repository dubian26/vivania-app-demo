import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { FileResult } from './file-result'
import type { GetAssemblyMinutesQuery } from './get-assembly-minutes.query'
import { MinutesService } from './minutes.service'

/**
 * F4-01/F4-07 (D-040): the minutes of a finished assembly: a draft drawn
 * from the records of the day until approved, then the frozen PDF
 * (D-041).
 */
@Injectable()
export class GetAssemblyMinutesHandler
  implements RequestHandler<GetAssemblyMinutesQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly minutesService: MinutesService,
  ) { }

  async handle(request: GetAssemblyMinutesQuery): Promise<FileResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status !== 'FINISHED') throw AssemblyError.NotFinished()
    return this.minutesService.pdf(assembly)
  }
}
