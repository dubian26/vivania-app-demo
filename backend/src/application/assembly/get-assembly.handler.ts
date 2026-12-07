import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { GetAssemblyQuery } from './get-assembly.query'
import type { AssemblyResult } from './search-assemblies.query'

@Injectable()
export class GetAssemblyHandler
  implements RequestHandler<GetAssemblyQuery, AssemblyResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async handle(request: GetAssemblyQuery): Promise<AssemblyResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.id)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    return assembly.toResult()
  }
}
