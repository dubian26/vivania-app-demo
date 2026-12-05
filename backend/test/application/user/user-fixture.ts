import { User } from '@/domain/user/user'

export type AccountState = 'pending' | 'active' | 'deactivated'

/** A user in one of the three account states that drive sign-in. */
export function userIn(state: AccountState, roleId: string | null = null) {
  const verified = state !== 'pending'
  const active = state === 'active'

  return User.fromDB({
    id: 'user-id',
    email: 'ana@example.com',
    password: 'stored-hash',
    firstName: 'Ana',
    lastName: 'Pérez',
    roleId,
    active,
    emailVerified: verified,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
}
