import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import type { ListMembersQuery } from './list-members.query'
import { MemberResult, toMemberResult } from './membership-result'

@Injectable()
export class ListMembersHandler
  implements RequestHandler<ListMembersQuery, MemberResult[]> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly membershipRepository: MembershipRepository,
  ) { }

  async handle(request: ListMembersQuery): Promise<MemberResult[]> {
    this.authService.authorizedTo('/copropiedades/miembros')
    this.validator.parse(uuidCheck(), request.condominiumId)

    const condominium = await this.condominiumRepository.findById(
      request.condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()

    const members = await this.membershipRepository.listByCondominium(
      request.condominiumId,
    )
    return members.map(toMemberResult)
  }
}
