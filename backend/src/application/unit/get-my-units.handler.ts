import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import type { CondominiumRules } from '@/domain/condominium/condominium'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { roundCoefficient } from '@/domain/unit/unit'
import { MyUnit, UnitRepository } from '@/domain/unit/unit-repository'
import type { GetMyUnitsQuery } from './get-my-units.query'

export interface MyCondominiumInfo {
  id: string
  name: string
  taxId: string
  address: string
  city: string
  phone: string | null
  email: string | null
}

export interface MyUnitsResult {
  condominium: MyCondominiumInfo
  rules: CondominiumRules
  units: MyUnit[]
  /** Sum of the coefficients of the units the user owns. */
  ownedCoefficient: number
}

/**
 * "Mis unidades": the units of the active condominium linked to the current
 * user, plus the condominium data and its rules. Works for any membership
 * role: what matters is the link to the unit, not the role.
 */
@Injectable()
export class GetMyUnitsHandler
  implements RequestHandler<GetMyUnitsQuery, MyUnitsResult> {
  constructor(
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
    private readonly condominiumRepository: CondominiumRepository,
  ) { }

  async handle(): Promise<MyUnitsResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/mis-unidades/acceso')
    const user = this.authService.currentUser()

    const [condominium, units] = await Promise.all([
      this.condominiumRepository.findById(condominiumId),
      this.unitRepository.listByUser(condominiumId, user.id),
    ])
    if (!condominium) throw CondominiumError.NotExists()

    const props = condominium.toDB()
    return {
      condominium: {
        id: props.id,
        name: props.name,
        taxId: props.taxId,
        address: props.address,
        city: props.city,
        phone: props.phone,
        email: props.email,
      },
      rules: condominium.rules(),
      units,
      ownedCoefficient: ownedCoefficient(units),
    }
  }
}

function ownedCoefficient(units: MyUnit[]) {
  const owned = units.filter((unit) => unit.relation === 'OWNER')
  const total = owned.reduce((sum, unit) => sum + unit.coefficient, 0)
  return roundCoefficient(total)
}
