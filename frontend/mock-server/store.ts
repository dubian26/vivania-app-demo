import { DEFAULT_THEME } from "@/lib/themes"
import type { NoticeModel, RollUnitModel } from "@/models/convocation-model"
import type { CondominiumModel } from "@/models/condominium-model"
import type { PermissionModel } from "@/models/permission-model"
import type { RoleModel } from "@/models/role-model"
import type { UserInfoModel } from "@/models/user-info-model"
import {
  seedAgendaItems,
  seedAssemblies,
  seedCondominiums,
  seedMemberships,
  seedPermissions,
  seedRolePermissions,
  seedRoles,
  seedUnitResidents,
  seedUnits,
  seedUsers,
  type MockAgendaItem,
  type MockAssemblyEvent,
  type MockAttendanceMove,
  type MockAttendee,
  type MockMinutesReview,
  type MockBallot,
  type MockProposal,
  type MockSecretVote,
  type MockConfirmation,
  type MockVoting,
  type MockVerification,
  type MockAssembly,
  type MockAssemblyDocument,
  type MockProxy,
  type MockUpload,
  type MockMembership,
  type MockUnit,
  type MockUnitResident,
  type MockUser,
} from "./seed"
import type { MockAuditEntry } from "./audit"

/**
 * Data store for demo mode. Handlers read and mutate it synchronously in
 * memory (on globalThis, so it survives hot reloads in dev). When Upstash
 * Redis is configured, persistence.ts loads it from Redis before each
 * request and saves it after each write, so every Vercel instance shares
 * the same data. Without Redis it lives only in memory.
 */
export interface MockDb {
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
  assemblies: MockAssembly[]
  agendaItems: MockAgendaItem[]
  assemblyEvents: MockAssemblyEvent[]
  /** F4-04 (D-039): append-only audit trail, chained by hashes. */
  auditEntries: MockAuditEntry[]
  attendees: MockAttendee[]
  /** F4-02/F4-03 (D-041): review and approval of the minutes. */
  minutesReviews: MockMinutesReview[]
  attendanceMoves: MockAttendanceMove[]
  verifications: MockVerification[]
  confirmations: MockConfirmation[]
  votings: MockVoting[]
  ballots: MockBallot[]
  /** F5-02 (D-044): answers of secret votings, apart from the ballots. */
  secretVotes: MockSecretVote[]
  /** F5-03 (D-044): proposals raised during the session. */
  proposals: MockProposal[]
  rollUnits: RollUnitModel[]
  notices: NoticeModel[]
  documents: MockAssemblyDocument[]
  proxies: MockProxy[]
  uploads: MockUpload[]
  /** Color theme of the whole platform (D-038). */
  theme: string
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
    assemblies: seedAssemblies(),
    agendaItems: seedAgendaItems(),
    assemblyEvents: [],
    auditEntries: [],
    attendees: [],
    minutesReviews: [],
    attendanceMoves: [],
    verifications: [],
    confirmations: [],
    votings: [],
    ballots: [],
    secretVotes: [],
    proposals: [],
    rollUnits: [],
    notices: [],
    documents: [],
    proxies: [],
    uploads: [],
    theme: DEFAULT_THEME,
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __vivaniaMockDb?: MockDb
}

export const db = (): MockDb => (globalForDb.__vivaniaMockDb ??= createDb())

export const resetDb = () => {
  globalForDb.__vivaniaMockDb = createDb()
}

/** JSON-safe copy of the store (Maps and Sets become plain objects). */
export type MockDbSnapshot = Omit<MockDb, "rolePermissions" | "otpSentAt"> & {
  rolePermissions: Record<string, string[]>
  otpSentAt: Record<string, number>
}

export function exportDb(): MockDbSnapshot {
  const current = db()
  const rolePermissions: Record<string, string[]> = {}
  for (const [roleId, ids] of current.rolePermissions)
    rolePermissions[roleId] = [...ids]

  const otpSentAt = Object.fromEntries(current.otpSentAt)
  return { ...current, rolePermissions, otpSentAt }
}

let lists: string[] | null = null
const listKeys = () =>
  (lists ??= Object.entries(createDb())
    .filter(([, value]) => Array.isArray(value))
    .map(([key]) => key))

export function importDb(snapshot: MockDbSnapshot) {
  const rolePermissions = new Map<string, Set<string>>()
  for (const [roleId, ids] of Object.entries(snapshot.rolePermissions))
    rolePermissions.set(roleId, new Set(ids))

  const otpEntries = Object.entries(snapshot.otpSentAt)
  const otpSentAt = new Map(otpEntries)
  // A snapshot saved before a list existed (e.g. uploads) gets it empty.
  const empty = Object.fromEntries(
    listKeys().map((key) => [key, []])
  ) as Partial<MockDbSnapshot>
  const permissions = withNewPermissions(snapshot, rolePermissions)
  globalForDb.__vivaniaMockDb = {
    ...empty,
    ...snapshot,
    permissions,
    rolePermissions,
    otpSentAt,
  }
}

/**
 * A snapshot saved before a permission existed (e.g. F4-04 Auditoría)
 * gets it with the grants of the seed, so the demo data is kept instead
 * of starting over with a new MOCK_SEED_VERSION.
 */
function withNewPermissions(
  snapshot: MockDbSnapshot,
  rolePermissions: Map<string, Set<string>>
): PermissionModel[] {
  const seeded = seedPermissions()
  const known = new Set(snapshot.permissions.map((p) => p.id))
  const added = seeded.filter((p) => !known.has(p.id))
  if (added.length === 0) return snapshot.permissions
  const grants = seedRolePermissions(seeded)
  for (const [roleId, ids] of grants) {
    const current = rolePermissions.get(roleId) ?? new Set<string>()
    for (const permission of added) {
      if (ids.has(permission.id)) current.add(permission.id)
    }
    rolePermissions.set(roleId, current)
  }
  return [...snapshot.permissions, ...added]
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

// Residents and owners have no platform role: no platform permissions.
export const permissionsOfRole = (roleId: string | null): PermissionModel[] => {
  if (!roleId) return []

  const assigned = db().rolePermissions.get(roleId) ?? new Set<string>()
  return db().permissions.filter((p) => assigned.has(p.id))
}

export const toUserInfo = (user: MockUser): UserInfoModel => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  roleId: user.roleId,
  roleName: user.roleId ? findRoleById(user.roleId)?.name : undefined,
})
