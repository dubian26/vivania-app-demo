import type { AccessibleCondominiumModel } from "@/models/condominium-model"
import type { PermissionModel } from "@/models/permission-model"
import type { UserInfoModel } from "@/models/user-info-model"
import { Errors } from "./errors"
import { requireUser, type MockContext } from "./http"
import { db, findCondominiumById, findMembership, findRoleById, permissionsOfRole } from "./store"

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

const isPlatformAdmin = (permissions: PermissionModel[]) =>
  permissions.some((p) => p.active && p.path === PLATFORM_ADMIN_PERMISSION)

export function resolveAccess(userId: string, condominiumId: string, platform: PermissionModel[]) {
  const condominium = findCondominiumById(condominiumId)
  if (!condominium || !condominium.active) return null

  const membership = findMembership(userId, condominiumId)
  if (membership?.active) return { condominium, roleId: membership.roleId as string | null }

  return isPlatformAdmin(platform) ? { condominium, roleId: null } : null
}

export function resolveContext(user: UserInfoModel): RequestContext {
  const platform = permissionsOfRole(user.roleId)
  const access = user.condominiumId ? resolveAccess(user.id, user.condominiumId, platform) : null
  if (!access) return { user, permissions: platform, condominiumId: null }

  const merged = new Map(platform.map((p) => [p.id, p]))
  if (access.roleId) for (const p of permissionsOfRole(access.roleId)) merged.set(p.id, p)

  return { user, permissions: [...merged.values()], condominiumId: access.condominium.id }
}

/** Equivalent of the global guard for private endpoints. */
export async function requireContext(ctx: MockContext): Promise<RequestContext> {
  return resolveContext(await requireUser(ctx))
}

export function authorize(context: RequestContext, path: string) {
  if (!context.permissions.some((p) => p.active && p.path === path)) throw Errors.notAuthorized()
}

export function requireCondominiumId(context: RequestContext): string {
  if (!context.condominiumId) throw Errors.condominiumNotSelected()
  return context.condominiumId
}

export function listAccessible(user: UserInfoModel): AccessibleCondominiumModel[] {
  const result: AccessibleCondominiumModel[] = db()
    .memberships.filter((m) => m.userId === user.id && m.active)
    .map((m) => ({ membership: m, condominium: findCondominiumById(m.condominiumId) }))
    .filter(({ condominium }) => condominium?.active)
    .map(({ membership, condominium }) => ({
      id: condominium!.id,
      name: condominium!.name,
      city: condominium!.city,
      roleId: membership.roleId,
      roleName: findRoleById(membership.roleId)?.name ?? "",
    }))

  if (isPlatformAdmin(permissionsOfRole(user.roleId))) {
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

/** After login: auto-select the condominium when the user belongs to exactly one. */
export function withDefaultCondominium(user: UserInfoModel): UserInfoModel {
  if (user.condominiumId) return user
  const memberships = listAccessible(user).filter((item) => item.roleId !== null)
  if (memberships.length !== 1) return { ...user, condominiumId: null, condominiumName: null }
  return { ...user, condominiumId: memberships[0].id, condominiumName: memberships[0].name }
}
