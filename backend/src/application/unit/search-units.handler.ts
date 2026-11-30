import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import type { Result } from '@/base/models/result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { UnitRepository } from '@/domain/unit/unit-repository'
import type { SearchUnitsQuery, UnitResult } from './search-units.query'
import { searchUnitsSchema } from './search-units.schema'

@Injectable()
export class SearchUnitsHandler
  implements RequestHandler<SearchUnitsQuery, Result<UnitResult>> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
  ) { }

  async handle(request: SearchUnitsQuery): Promise<Result<UnitResult>> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/acceso')
    const input = this.validator.parse(searchUnitsSchema, request.input)
    const filters = {
      condominiumId,
      search: input.search || undefined,
      type: input.type,
    }

    const [units, totalRows] = await Promise.all([
      this.unitRepository.search({
        ...filters,
        skip: input.skip,
        take: input.take,
      }),
      this.unitRepository.totalRows(filters),
    ])

    return { totalRows, data: units.map((unit) => unit.toResult()) }
  }
}
