import { LoginUserHandler } from '@/application/user/login-user.handler'
import { LoginUserQuery } from '@/application/user/login-user.query'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import type { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import { createTestContext } from '../test-context'
import { userIn } from './user-fixture'

describe('LoginUserHandler', () => {
  function setup(user: User | null) {
    const userRepo = { findByEmail: jest.fn().mockResolvedValue(user) }
    const passwordHasher = { compare: jest.fn().mockResolvedValue(true) }
    const handler = new LoginUserHandler(
      createTestContext().validator,
      userRepo as unknown as UserRepository,
      passwordHasher as unknown as PasswordHasher,
    )
    const request = new LoginUserQuery({
      email: 'ana@example.com',
      password: 'Secure1!',
    })
    return { handler, request, passwordHasher }
  }

  it('signs in an active account without platform role', async () => {
    const { handler, request } = setup(userIn('active'))

    const result = await handler.handle(request)

    expect(result.id).toBe('user-id')
    expect(result.roleId).toBeNull()
  })

  it('rejects an account deactivated by an administrator', async () => {
    const { handler, request } = setup(userIn('deactivated'))

    await expect(handler.handle(request)).rejects.toMatchObject({
      code: 'User.Inactive',
    })
  })

  it('asks to verify the email of a pending account', async () => {
    const { handler, request } = setup(userIn('pending'))

    await expect(handler.handle(request)).rejects.toMatchObject({
      code: 'User.EmailNotVerified',
    })
  })

  it('does not reveal the state with a wrong password', async () => {
    const { handler, request, passwordHasher } = setup(userIn('deactivated'))
    passwordHasher.compare.mockResolvedValue(false)

    await expect(handler.handle(request)).rejects.toMatchObject({
      code: 'User.InvalidCredentials',
    })
  })
})
