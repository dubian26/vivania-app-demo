// PLATFORM roles are assigned to users; CONDOMINIUM roles are granted
// through memberships inside a condominium.
export const ROLE_SCOPES = ["PLATFORM", "CONDOMINIUM"] as const

export type RoleScope = (typeof ROLE_SCOPES)[number]

export const ROLE_SCOPE_LABELS: Record<RoleScope, string> = {
  PLATFORM: "Plataforma",
  CONDOMINIUM: "Copropiedad",
}

// Role returned by the backend (RoleResult).
export interface RoleModel {
  id: string
  name: string
  description: string | null
  scope: RoleScope
  createdAt: string
  updatedAt: string
}

export interface RoleCreateModel {
  name: string
  description?: string
  scope?: RoleScope
}

export interface RoleUpdateModel {
  id: string
  name?: string
  description?: string
  scope?: RoleScope
}
