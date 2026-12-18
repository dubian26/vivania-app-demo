export const VOTING_BASES = ["COEFFICIENT", "UNIT"] as const

export type VotingBasis = (typeof VOTING_BASES)[number]

export const VOTING_BASIS_LABELS: Record<VotingBasis, string> = {
  COEFFICIENT: "Por coeficiente de copropiedad",
  UNIT: "Una unidad, un voto",
}

// Rules (reglamento) that drive quorum and majorities (Ley 675 de 2001).
export interface CondominiumRulesModel {
  quorumPercent: number
  qualifiedMajorityPercent: number
  maxProxiesPerPerson: number | null
  votingBasis: VotingBasis
  delinquentCanVote: boolean
  // F2-06: minimum calendar days of notice (Ley 675 art. 39), D-025.
  ordinaryNoticeDays: number
  extraordinaryNoticeDays: number
  // F4-05 (D-043): Saturday counts when setting the second call (art. 41).
  saturdayIsBusinessDay: boolean
}

// Floor of art. 39 for the ordinary assembly.
export const LEGAL_ORDINARY_NOTICE_DAYS = 15

export interface CondominiumModel {
  id: string
  name: string
  taxId: string
  address: string
  city: string
  phone: string | null
  email: string | null
  active: boolean
  createdAt: string
  updatedAt: string
  rules: CondominiumRulesModel
}

export interface CondominiumCreateModel {
  name: string
  taxId: string
  address: string
  city: string
  phone?: string | null
  email?: string | null
}

export type CondominiumUpdateModel = Partial<CondominiumCreateModel> & {
  id: string
  active?: boolean
}

// Condominium the current user can enter (GET /auth/condominiums).
export interface AccessibleCondominiumModel {
  id: string
  name: string
  city: string
  roleId: string | null
  roleName: string
}

export interface MemberModel {
  id: string
  userId: string
  email: string
  fullName: string
  roleId: string
  roleName: string
  active: boolean
  createdAt: string
}

export interface MemberCreateModel {
  email: string
  roleId: string
  // Only needed when the email does not belong to an existing user.
  firstName?: string
  lastName?: string
}

export interface MemberUpdateModel {
  roleId?: string
  active?: boolean
}
