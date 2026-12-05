// Authenticated user data returned by the backend in the login body.
// Tokens do not travel here: the backend sets them as httpOnly cookies.
export interface UserInfoModel {
  id: string
  email: string
  firstName: string
  lastName: string
  // Platform role (staff). Null for residents/owners: their permissions come
  // from the membership of the active condominium.
  roleId: string | null
  roleName?: string
  // Active condominium (tenant). Null until the user selects one.
  condominiumId?: string | null
  condominiumName?: string | null
}
