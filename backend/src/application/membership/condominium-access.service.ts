import { BaseError } from '@/base/errors/base-error'
import { PermissionModel } from '@/base/models/permission-model'
import { UserInfo } from '@/base/models/user-info'
import { Injectable } from '@/base/util/injectable'
import { Condominium } from '@/domain/condominium/condominium'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { PermissionRepository } from '@/domain/permission/permission-repository'
import { UserRepository } from '@/domain/user/user-repository'

/**
 * Permission that identifies a platform administrator (can enter any
 * condominium).
 */
export const PLATFORM_ADMIN_PERMISSION = '/copropiedades/acceso'
export const PLATFORM_ADMIN_ROLE_LABEL = 'Administrador de plataforma'

export interface CondominiumAccess {
  condominium: Condominium
  // Role granted by the membership; null when entering as platform admin.
  roleId: string | null
}

export interface AccessibleCondominium {
  id: string
  name: string
  city: string
  roleId: string | null
  roleName: string
}

export interface ResolvedContext {
  permissions: PermissionModel[]
  condominiumId: string | null
}

/**
 * Decides which condominium (tenant) a user may act on and the effective
 * permissions there: platform role permissions + membership role permissions.
 * Used by JwtAuthGuard on every request, so revoking a membership takes
 * effect immediately even if the token still names the condominium.
 */
@Injectable()
export class CondominiumAccessService {
  constructor(
    private readonly condominiumRepository: CondominiumRepository,
    private readonly membershipRepository: MembershipRepository,
    private readonly permissionRepository: PermissionRepository,
    private readonly userRepository: UserRepository,
  ) { }

  /**
   * The user behind a valid token, read again from the database: a
   * deactivated or deleted account loses its session right away, and a
   * platform role change applies without waiting for a new token. The
   * active condominium still comes from the token (validated later).
   */
  async currentUser(token: UserInfo): Promise<UserInfo> {
    const user = await this.userRepository.findById(token.id)
    if (!user || !user.active) throw BaseError.UserInactive()

    return {
      ...user.toUserInfo(),
      condominiumId: token.condominiumId ?? null,
      condominiumName: token.condominiumName ?? null,
    }
  }

  // Residents and owners have no platform role: no platform permissions.
  async platformPermissions(
    roleId: string | null,
  ): Promise<PermissionModel[]> {
    if (!roleId) return []

    const permissions = await this.permissionRepository.listByRole(roleId)
    return permissions.map((permission) => permission.toResult())
  }

  isPlatformAdmin(permissions: PermissionModel[]): boolean {
    return permissions.some(
      (p) => p.active && p.path === PLATFORM_ADMIN_PERMISSION,
    )
  }

  async resolveContext(user: UserInfo): Promise<ResolvedContext> {
    const platform = await this.platformPermissions(user.roleId)
    if (!user.condominiumId)
      return { permissions: platform, condominiumId: null }

    const access = await this.resolveAccess(
      user.id,
      user.condominiumId,
      platform,
    )
    if (!access) return { permissions: platform, condominiumId: null }
    if (!access.roleId)
      return { permissions: platform, condominiumId: access.condominium.id }

    const scoped = await this.platformPermissions(access.roleId)
    const merged = new Map<string, PermissionModel>()
    for (const permission of platform) {
      merged.set(permission.id, permission)
    }

    for (const permission of scoped) {
      const current = merged.get(permission.id)
      if (!current || (!current.active && permission.active))
        merged.set(permission.id, permission)
    }

    const permissions = [...merged.values()]
    return { permissions, condominiumId: access.condominium.id }
  }

  async resolveAccess(
    userId: string,
    condominiumId: string,
    platformPermissions: PermissionModel[],
  ): Promise<CondominiumAccess | null> {
    const condominium = await this.condominiumRepository.findById(condominiumId)
    if (!condominium || !condominium.active) return null

    const membership = await this.membershipRepository.findByUserAndCondominium(
      userId,
      condominiumId,
    )
    if (membership?.active) return { condominium, roleId: membership.roleId }

    return this.isPlatformAdmin(platformPermissions)
      ? { condominium, roleId: null }
      : null
  }

  async listAccessible(user: UserInfo): Promise<AccessibleCondominium[]> {
    const [memberships, platform] = await Promise.all([
      this.membershipRepository.listActiveByUser(user.id),
      this.platformPermissions(user.roleId),
    ])

    const result: AccessibleCondominium[] = memberships.map((m) => ({
      id: m.condominiumId,
      name: m.condominiumName,
      city: m.condominiumCity,
      roleId: m.roleId,
      roleName: m.roleName,
    }))

    if (this.isPlatformAdmin(platform)) {
      const known = new Set(result.map((item) => item.id))
      const all = await this.condominiumRepository.listActive()
      for (const condominium of all) {
        if (known.has(condominium.id)) continue
        const { city } = condominium.toResult()
        result.push({
          id: condominium.id,
          name: condominium.name,
          city,
          roleId: null,
          roleName: PLATFORM_ADMIN_ROLE_LABEL,
        })
      }
    }

    return result.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }

  /**
   * After login: auto-select the condominium when the user belongs to
   * exactly one.
   */
  async withDefaultCondominium(user: UserInfo): Promise<UserInfo> {
    if (user.condominiumId) return user

    const memberships = await this.membershipRepository.listActiveByUser(
      user.id,
    )
    if (memberships.length !== 1)
      return { ...user, condominiumId: null, condominiumName: null }

    return {
      ...user,
      condominiumId: memberships[0].condominiumId,
      condominiumName: memberships[0].condominiumName,
    }
  }
}
