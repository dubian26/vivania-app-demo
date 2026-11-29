export interface UserInfo {
  id: string
  email: string
  firstName: string
  lastName: string
  roleId: string
  roleName?: string
  // Active condominium (tenant). Null/undefined until the user selects one.
  condominiumId?: string | null
  condominiumName?: string | null
}
