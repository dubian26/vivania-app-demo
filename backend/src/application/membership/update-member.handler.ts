import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { MembershipError } from '@/domain/membership/membership-error'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { RoleRepository } from '@/domain/role/role-repository'
import type { UpdateMemberCommand } from './update-member.command'
import { updateMemberSchema } from './update-member.schema'

@Injectable()
export class UpdateMemberHandler
  implements RequestHandler<UpdateMemberCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly membershipRepository: MembershipRepository,
    private readonly roleRepository: RoleRepository,
  ) { }

  async handle(request: UpdateMemberCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/miembros')
    const input = this.validator.parse(updateMemberSchema, request.input)

    const membership = await this.membershipRepository.findById(
      input.membershipId,
    )
    if (!membership || membership.condominiumId !== input.condominiumId)
      throw MembershipError.NotExists()

    if (input.roleId && input.roleId !== membership.roleId) {
      const role = await this.roleRepository.findById(input.roleId)
      if (!role || role.scope !== 'CONDOMINIUM')
        throw MembershipError.InvalidRole()
      membership.changeRole(role.id)
    }

    const wasActive = membership.active
    if (input.active !== undefined) membership.setActive(input.active)

    await this.membershipRepository.update(membership)
    const message = updateMessage(wasActive, membership.active)
    return { id: membership.id, message }
  }
}

// Inactive members keep their role and unit links but cannot enter the
// condominium; open sessions end on the next request (D-011, F0-10).
function updateMessage(wasActive: boolean, active: boolean) {
  if (wasActive && !active) {
    return 'Miembro inactivado: ya no puede entrar a la copropiedad.'
  }
  if (!wasActive && active) {
    return 'Miembro reactivado: puede volver a entrar a la copropiedad.'
  }
  return 'Miembro actualizado con éxito.'
}
