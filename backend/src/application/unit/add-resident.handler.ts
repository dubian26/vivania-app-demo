import { UserInvitationService } from '@/application/user/user-invitation.service'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { Membership } from '@/domain/membership/membership'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { Role } from '@/domain/role/role'
import { RoleError } from '@/domain/role/role-error'
import { RoleRepository } from '@/domain/role/role-repository'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { UnitResident } from '@/domain/unit/unit-resident'
import { randomUUID } from 'node:crypto'
import type { AddResidentCommand } from './add-resident.command'
import { addResidentSchema } from './add-resident.schema'

/**
 * Links a person to a unit. When the person is not yet part of the
 * condominium a membership is created with the role that matches the
 * relation (owner -> Propietario, tenant/resident -> Residente).
 */
@Injectable()
export class AddResidentHandler
  implements RequestHandler<AddResidentCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
    private readonly membershipRepository: MembershipRepository,
    private readonly roleRepository: RoleRepository,
    private readonly invitationService: UserInvitationService,
  ) { }

  async handle(request: AddResidentCommand): Promise<IdResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/residentes')
    const input = this.validator.parse(addResidentSchema, request.input)

    const unit = await this.unitRepository.findById(condominiumId, input.unitId)
    if (!unit) throw UnitError.NotExists()

    const { user, invited, emailSent } =
      await this.invitationService.findOrInvite(input)

    const linked = await this.unitRepository.findResidentByUser(
      unit.id,
      user.id,
    )
    if (linked) throw UnitError.ResidentAlreadyExists()

    const resident = UnitResident.create({
      id: randomUUID(),
      unitId: unit.id,
      userId: user.id,
      relation: input.relation,
      startDate: input.startDate ? new Date(input.startDate) : null,
    })
    await this.unitRepository.insertResident(resident)
    await this.ensureMembership(user.id, condominiumId, input.relation)

    const message = invitationMessage(invited, emailSent)

    return { id: resident.id, message }
  }

  private async ensureMembership(
    userId: string,
    condominiumId: string,
    relation: string,
  ) {
    const membership = await this.membershipRepository.findByUserAndCondominium(
      userId,
      condominiumId,
    )
    if (membership) {
      if (!membership.active) {
        membership.setActive(true)
        await this.membershipRepository.update(membership)
      }
      return
    }

    const roleName = relation === 'OWNER' ? Role.PROPIETARIO : Role.RESIDENTE
    const role = await this.roleRepository.findByName(roleName)
    if (!role) throw RoleError.NotExists()

    await this.membershipRepository.insert(
      Membership.create({
        id: randomUUID(),
        userId,
        condominiumId,
        roleId: role.id,
      }),
    )
  }
}

function invitationMessage(invited: boolean, emailSent: boolean) {
  if (!invited) return 'Persona vinculada a la unidad con éxito.'
  if (emailSent) {
    return 'Persona vinculada. Se envió una invitación para activar su cuenta.'
  }

  return (
    'Persona vinculada, pero no se pudo enviar la invitación. ' +
    'Puede solicitar un código en la página de activación.'
  )
}
