import type { AccessibleCondominiumModel } from "@/models/condominium-model"
import type { PermissionModel } from "@/models/permission-model"
import type { UserInfoModel } from "@/models/user-info-model"
import { Errors } from "./errors"
import { requireUser, type MockContext } from "./http"
import {
  db,
  findCondominiumById,
  findMembership,
  findRoleById,
  permissionsOfRole,
} from "./store"

// Mirrors backend CondominiumAccessService + JwtAuthGuard: effective
// permissions are the platform role permissions plus those of the role held
// in the active condominium (validated against the current membership).

export const PLATFORM_ADMIN_PERMISSION = "/copropiedades/acceso"
const PLATFORM_ADMIN_ROLE_LABEL = "Administrador de plataforma"

export interface RequestContext {
  user: UserInfoModel
  permissions: PermissionModel[]
  condominiumId: string | null
}

const hasPermission = (permissions: PermissionModel[], path: string) =>
  permissions.some((p) => p.active && p.path === path)

const isPlatformAdmin = (permissions: PermissionModel[]) =>
  hasPermission(permissions, PLATFORM_ADMIN_PERMISSION)

export function resolveAccess(
  userId: string,
  condominiumId: string,
  platform: PermissionModel[]
) {
  const condominium = findCondominiumById(condominiumId)
  if (!condominium || !condominium.active) return null

  const membership = findMembership(userId, condominiumId)
  if (membership?.active) {
    const roleId: string | null = membership.roleId
    return { condominium, roleId }
  }

  if (!isPlatformAdmin(platform)) return null
  return { condominium, roleId: null }
}

export function resolveContext(user: UserInfoModel): RequestContext {
  const platform = permissionsOfRole(user.roleId)
  const withoutCondominium = {
    user,
    permissions: platform,
    condominiumId: null,
  }
  if (!user.condominiumId) return withoutCondominium

  const access = resolveAccess(user.id, user.condominiumId, platform)
  if (!access) return withoutCondominium

  const merged = new Map<string, PermissionModel>()
  for (const permission of platform) merged.set(permission.id, permission)

  if (access.roleId) {
    const scoped = permissionsOfRole(access.roleId)
    for (const permission of scoped) merged.set(permission.id, permission)
  }

  const permissions = [...merged.values()]
  return { user, permissions, condominiumId: access.condominium.id }
}

/** Equivalent of the global guard for private endpoints. */
export async function requireContext(
  ctx: MockContext
): Promise<RequestContext> {
  const user = await requireUser(ctx)
  return resolveContext(user)
}

export function authorize(context: RequestContext, path: string) {
  const allowed = hasPermission(context.permissions, path)
  if (!allowed) throw Errors.notAuthorized()
}

export function requireCondominiumId(context: RequestContext): string {
  if (!context.condominiumId) throw Errors.condominiumNotSelected()
  return context.condominiumId
}

/** Condominiums reachable through the user's active memberships. */
function membershipCondominiums(userId: string) {
  const result: AccessibleCondominiumModel[] = []

  for (const membership of db().memberships) {
    if (membership.userId !== userId || !membership.active) continue

    const condominium = findCondominiumById(membership.condominiumId)
    if (!condominium?.active) continue

    const role = findRoleById(membership.roleId)
    result.push({
      id: condominium.id,
      name: condominium.name,
      city: condominium.city,
      roleId: membership.roleId,
      roleName: role?.name ?? "",
    })
  }

  return result
}

export function listAccessible(
  user: UserInfoModel
): AccessibleCondominiumModel[] {
  const result = membershipCondominiums(user.id)
  const platform = permissionsOfRole(user.roleId)

  if (isPlatformAdmin(platform)) {
    const known = new Set(result.map((item) => item.id))

    for (const condominium of db().condominiums) {
      if (!condominium.active || known.has(condominium.id)) continue

      result.push({
        id: condominium.id,
        name: condominium.name,
        city: condominium.city,
        roleId: null,
        roleName: PLATFORM_ADMIN_ROLE_LABEL,
      })
    }
  }

  return result.sort((a, b) => a.name.localeCompare(b.name, "es"))
}

/**
 * After login: auto-select the condominium when the user belongs to
 * exactly one.
 */
export function withDefaultCondominium(user: UserInfoModel): UserInfoModel {
  if (user.condominiumId) return user

  const memberships = membershipCondominiums(user.id)
  if (memberships.length !== 1) {
    return { ...user, condominiumId: null, condominiumName: null }
  }

  const [only] = memberships
  return { ...user, condominiumId: only.id, condominiumName: only.name }
}
