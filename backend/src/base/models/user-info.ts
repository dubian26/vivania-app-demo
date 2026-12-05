export interface UserInfo {
  id: string
  email: string
  firstName: string
  lastName: string
  // Platform role (staff). Null for residents/owners, whose permissions come
  // from the membership of the active condominium.
  roleId: string | null
  roleName?: string
  // Active condominium (tenant). Null/undefined until the user selects one.
  condominiumId?: string | null
  condominiumName?: string | null
}
