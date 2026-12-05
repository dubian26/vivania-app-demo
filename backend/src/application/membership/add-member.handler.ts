import { UserInvitationService } from '@/application/user/user-invitation.service'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { Membership } from '@/domain/membership/membership'
import { MembershipError } from '@/domain/membership/membership-error'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { RoleRepository } from '@/domain/role/role-repository'
import { randomUUID } from 'node:crypto'
import type { AddMemberCommand } from './add-member.command'
import { addMemberSchema } from './add-member.schema'

@Injectable()
export class AddMemberHandler
  implements RequestHandler<AddMemberCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly membershipRepository: MembershipRepository,
    private readonly roleRepository: RoleRepository,
    private readonly invitationService: UserInvitationService,
  ) { }

  async handle(request: AddMemberCommand): Promise<IdResult> {
    this.authService.authorizedTo('/copropiedades/miembros')
    const input = this.validator.parse(addMemberSchema, request.input)

    const condominium = await this.condominiumRepository.findById(
      input.condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()

    const role = await this.roleRepository.findById(input.roleId)
    if (!role || role.scope !== 'CONDOMINIUM')
      throw MembershipError.InvalidRole()

    const { user, invited, emailSent } =
      await this.invitationService.findOrInvite(input)

    const existing = await this.membershipRepository.findByUserAndCondominium(
      user.id,
      condominium.id,
    )
    if (existing) throw MembershipError.AlreadyExists()

    const membership = Membership.create({
      id: randomUUID(),
      userId: user.id,
      condominiumId: condominium.id,
      roleId: role.id,
    })
    await this.membershipRepository.insert(membership)

    // Already had an account: let them know they can enter now.
    if (!invited)
      await this.invitationService.notifyAdded(user, condominium.name)

    const message = invitationMessage(invited, emailSent)

    return { id: membership.id, message }
  }
}

function invitationMessage(invited: boolean, emailSent: boolean) {
  if (!invited) return 'Miembro agregado con éxito.'
  if (emailSent) {
    return 'Miembro agregado. Se envió una invitación para activar su cuenta.'
  }

  return (
    'Miembro agregado, pero no se pudo enviar la invitación. ' +
    'Puede solicitar un código en la página de activación.'
  )
}
