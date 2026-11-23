import type { PermissionModel } from "@/models/permission-model"
import type { RoleModel } from "@/models/role-model"
import type { UserInfoModel } from "@/models/user-info-model"
import {
  seedPermissions,
  seedRolePermissions,
  seedRoles,
  seedUsers,
  type MockUser,
} from "./seed"

/**
 * In-memory data store for demo mode. It lives on globalThis so it survives
 * hot reloads in dev, but it resets whenever a serverless instance starts
 * (e.g. Vercel cold starts). Swapping this for Turso/SQLite later only
 * requires replacing this module.
 */
interface MockDb {
  users: MockUser[]
  roles: RoleModel[]
  permissions: PermissionModel[]
  rolePermissions: Map<string, Set<string>>
  /** `${email}|${purpose}` -> timestamp (ms) of the last OTP sent. */
  otpSentAt: Map<string, number>
}

const createDb = (): MockDb => {
  const permissions = seedPermissions()
  return {
    users: seedUsers(),
    roles: seedRoles(),
    permissions,
    rolePermissions: seedRolePermissions(permissions),
    otpSentAt: new Map(),
  }
}

const globalForDb = globalThis as typeof globalThis & { __vivaniaMockDb?: MockDb }

export const db = (): MockDb => (globalForDb.__vivaniaMockDb ??= createDb())

export const resetDb = () => {
  globalForDb.__vivaniaMockDb = createDb()
}

export const findUserByEmail = (email: string) =>
  db().users.find((u) => u.email.toLowerCase() === email.toLowerCase())

export const findRoleById = (id: string) => db().roles.find((r) => r.id === id)

export const findRoleByName = (name: string) => db().roles.find((r) => r.name === name)

export const toUserInfo = (user: MockUser): UserInfoModel => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  roleId: user.roleId,
  roleName: findRoleById(user.roleId)?.name,
})
