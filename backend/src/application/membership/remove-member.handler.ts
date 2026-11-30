import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { MembershipError } from '@/domain/membership/membership-error'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import type { RemoveMemberCommand } from './remove-member.command'

@Injectable()
export class RemoveMemberHandler
  implements RequestHandler<RemoveMemberCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly membershipRepository: MembershipRepository,
  ) { }

  async handle(request: RemoveMemberCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/miembros')
    this.validator.parse(uuidCheck(), request.membershipId)

    const membership = await this.membershipRepository.findById(
      request.membershipId,
    )
    if (!membership || membership.condominiumId !== request.condominiumId)
      throw MembershipError.NotExists()

    await this.membershipRepository.delete(membership.id)
    return { id: membership.id, message: 'Miembro retirado de la copropiedad.' }
  }
}
