import type { MembershipDetail } from '@/domain/membership/membership'

export interface MemberResult {
  id: string
  userId: string
  email: string
  fullName: string
  roleId: string
  roleName: string
  active: boolean
  createdAt: Date
}

export const toMemberResult = (detail: MembershipDetail): MemberResult => ({
  id: detail.id,
  userId: detail.userId,
  email: detail.userEmail,
  fullName: `${detail.userFirstName} ${detail.userLastName}`,
  roleId: detail.roleId,
  roleName: detail.roleName,
  active: detail.active,
  createdAt: detail.createdAt,
})
