import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type {
  AssemblyResult,
  SearchAssembliesQuery,
} from './search-assemblies.query'
import { searchAssembliesSchema } from './search-assemblies.schema'

@Injectable()
export class SearchAssembliesHandler
  implements RequestHandler<SearchAssembliesQuery, Result<AssemblyResult>> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async handle(
    request: SearchAssembliesQuery,
  ): Promise<Result<AssemblyResult>> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const input = this.validator.parse(searchAssembliesSchema, request.input)
    const filters = { condominiumId, status: input.status }

    const [assemblies, totalRows] = await Promise.all([
      this.assemblyRepository.search({
        ...filters,
        skip: input.skip,
        take: input.take,
      }),
      this.assemblyRepository.totalRows(filters),
    ])

    const data = assemblies.map((assembly) => assembly.toResult())
    return { totalRows, data }
  }
}
