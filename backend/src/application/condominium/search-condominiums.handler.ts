import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type {
  CondominiumResult,
  SearchCondominiumsQuery,
} from './search-condominiums.query'
import { searchCondominiumsSchema } from './search-condominiums.schema'

type SearchResult = Result<CondominiumResult>

@Injectable()
export class SearchCondominiumsHandler
  implements RequestHandler<SearchCondominiumsQuery, SearchResult> {
  constructor(
    private readonly validator: Validator,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly authService: AuthService,
  ) { }

  async handle(request: SearchCondominiumsQuery): Promise<SearchResult> {
    this.authService.authorizedTo('/copropiedades/acceso')
    const input = this.validator.parse(searchCondominiumsSchema, request.input)
    const search = input.search || undefined

    const [records, totalRows] = await Promise.all([
      this.condominiumRepository.search({
        skip: input.skip,
        take: input.take,
        search,
      }),
      this.condominiumRepository.totalRows({ search }),
    ])

    return { totalRows, data: records.map((record) => record.toResult()) }
  }
}
