import { GoogleLoginUserCommand } from '@/application/user/google-login-user.command'
import { GoogleLoginUserHandler } from '@/application/user/google-login-user.handler'
import type { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import { createTestContext } from '../test-context'
import { userIn } from './user-fixture'

describe('GoogleLoginUserHandler', () => {
  function setup(existing: User | null) {
    const userRepo = {
      findByEmail: jest.fn().mockResolvedValue(existing),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const verifier = {
      verify: jest.fn().mockResolvedValue({
        email: 'ana@example.com',
        givenName: 'Ana',
        familyName: 'Pérez',
      }),
    }
    const handler = new GoogleLoginUserHandler(
      createTestContext().validator,
      userRepo as unknown as UserRepository,
      verifier,
    )
    const request = new GoogleLoginUserCommand({ token: 'google-token' })
    return { handler, request, userRepo }
  }

  it('creates an active account without platform role', async () => {
    const { handler, request, userRepo } = setup(null)

    const result = await handler.handle(request)

    const user = (userRepo.insert.mock.calls[0] as User[])[0]
    expect(user.roleId).toBeNull()
    expect(user.active).toBe(true)
    expect(result.roleId).toBeNull()
  })

  it('activates a pending (invited) account', async () => {
    const pending = userIn('pending')
    const { handler, request, userRepo } = setup(pending)

    await handler.handle(request)

    expect(pending.emailVerified).toBe(true)
    expect(pending.active).toBe(true)
    expect(userRepo.update).toHaveBeenCalledWith(pending)
  })

  it('rejects an account deactivated by an administrator', async () => {
    const deactivated = userIn('deactivated')
    const { handler, request, userRepo } = setup(deactivated)

    await expect(handler.handle(request)).rejects.toMatchObject({
      code: 'User.Inactive',
    })
    expect(deactivated.active).toBe(false)
    expect(userRepo.update).not.toHaveBeenCalled()
  })
})
