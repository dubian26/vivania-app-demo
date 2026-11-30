import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { UserInfo } from '@/base/models/user-info'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumAccessService } from './condominium-access.service'
import type { SwitchCondominiumCommand } from './switch-condominium.command'
import { switchCondominiumSchema } from './switch-condominium.schema'

/**
 * Changes the active condominium. The controller re-issues the auth cookies
 * with the returned UserInfo, so every following request carries it.
 */
@Injectable()
export class SwitchCondominiumHandler
  implements RequestHandler<SwitchCondominiumCommand, UserInfo> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly accessService: CondominiumAccessService,
  ) { }

  async handle(request: SwitchCondominiumCommand): Promise<UserInfo> {
    const input = this.validator.parse(switchCondominiumSchema, request.input)
    const user = this.authService.currentUser()

    if (input.condominiumId === null)
      return {
        ...this.baseUser(user),
        condominiumId: null,
        condominiumName: null,
      }

    const platform = await this.accessService.platformPermissions(user.roleId)
    const access = await this.accessService.resolveAccess(
      user.id,
      input.condominiumId,
      platform,
    )
    if (!access) throw CondominiumError.AccessDenied()

    return {
      ...this.baseUser(user),
      condominiumId: access.condominium.id,
      condominiumName: access.condominium.name,
    }
  }

  // The decoded JWT also carries iat/exp/iss: keep only UserInfo fields.
  private baseUser(user: UserInfo): UserInfo {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName: user.roleName,
    }
  }
}
