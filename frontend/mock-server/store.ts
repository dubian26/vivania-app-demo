import type { CondominiumModel } from "@/models/condominium-model"
import type { PermissionModel } from "@/models/permission-model"
import type { RoleModel } from "@/models/role-model"
import type { UserInfoModel } from "@/models/user-info-model"
import {
  seedCondominiums,
  seedMemberships,
  seedPermissions,
  seedRolePermissions,
  seedRoles,
  seedUnitResidents,
  seedUnits,
  seedUsers,
  type MockMembership,
  type MockUnit,
  type MockUnitResident,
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
  condominiums: CondominiumModel[]
  memberships: MockMembership[]
  units: MockUnit[]
  unitResidents: MockUnitResident[]
}

const createDb = (): MockDb => {
  const permissions = seedPermissions()
  const units = seedUnits()
  return {
    users: seedUsers(),
    roles: seedRoles(),
    permissions,
    rolePermissions: seedRolePermissions(permissions),
    otpSentAt: new Map(),
    condominiums: seedCondominiums(),
    memberships: seedMemberships(),
    units,
    unitResidents: seedUnitResidents(units),
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __vivaniaMockDb?: MockDb
}

export const db = (): MockDb => (globalForDb.__vivaniaMockDb ??= createDb())

export const resetDb = () => {
  globalForDb.__vivaniaMockDb = createDb()
}

export const findUserByEmail = (email: string) =>
  db().users.find((u) => u.email.toLowerCase() === email.toLowerCase())

export const findRoleById = (id: string) => db().roles.find((r) => r.id === id)

export const findRoleByName = (name: string) =>
  db().roles.find((r) => r.name === name)

export const findUserById = (id: string) => db().users.find((u) => u.id === id)

export const findCondominiumById = (id: string) =>
  db().condominiums.find((c) => c.id === id)

export const findMembership = (userId: string, condominiumId: string) =>
  db().memberships.find(
    (m) => m.userId === userId && m.condominiumId === condominiumId
  )

export const permissionsOfRole = (roleId: string): PermissionModel[] => {
  const assigned = db().rolePermissions.get(roleId) ?? new Set<string>()
  return db().permissions.filter((p) => assigned.has(p.id))
}

export const toUserInfo = (user: MockUser): UserInfoModel => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  roleId: user.roleId,
  roleName: findRoleById(user.roleId)?.name,
})
