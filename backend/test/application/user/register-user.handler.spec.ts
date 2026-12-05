import { RegisterUserCommand } from '@/application/user/register-user.command'
import { RegisterUserHandler } from '@/application/user/register-user.handler'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { TxManager } from '@/base/contracts/tx-manager'
import type { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import type { VerifyCode } from '@/domain/verify-code/verify-code'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'
import { createTestContext } from '../test-context'
import { userIn } from './user-fixture'

describe('RegisterUserHandler', () => {
  function setup(existing: User | null) {
    const userRepo = {
      findByEmail: jest.fn().mockResolvedValue(existing),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const codeRepo = { insert: jest.fn().mockResolvedValue(undefined) }
    const passwordHasher = { hash: jest.fn().mockResolvedValue('new-hash') }
    const txManager = {
      run: jest.fn(async (work: () => Promise<unknown>) => work()),
    }
    const emailService = { send: jest.fn().mockResolvedValue(undefined) }
    const handler = new RegisterUserHandler(
      createTestContext().validator,
      userRepo as unknown as UserRepository,
      codeRepo as unknown as VerifyCodeRepository,
      passwordHasher as unknown as PasswordHasher,
      txManager as unknown as TxManager,
      emailService,
    )
    const request = new RegisterUserCommand({
      email: 'Ana@Example.com',
      password: 'Secure1!',
      firstName: 'Otra',
      lastName: 'Persona',
    })
    return { handler, request, userRepo, codeRepo, emailService }
  }

  it('creates an account without platform role', async () => {
    const { handler, request, userRepo, codeRepo } = setup(null)

    await handler.handle(request)

    const user = (userRepo.insert.mock.calls[0] as User[])[0]
    expect(user.roleId).toBeNull()
    expect(user.email).toBe('ana@example.com')
    expect(user.password).toBe('new-hash')
    expect(user.active).toBe(false)
    const code = (codeRepo.insert.mock.calls[0] as VerifyCode[])[0]
    expect(code.purpose).toBe('REGISTRO')
  })

  it('only sends a code for a pending (invited) account', async () => {
    const pending = userIn('pending')
    const { handler, request, userRepo, codeRepo, emailService } =
      setup(pending)

    const result = await handler.handle(request)

    // Nothing changes until the mailbox owner enters the code.
    expect(userRepo.insert).not.toHaveBeenCalled()
    expect(userRepo.update).not.toHaveBeenCalled()
    expect(pending.password).toBe('stored-hash')
    expect(pending.firstName).toBe('Ana')
    const code = (codeRepo.insert.mock.calls[0] as VerifyCode[])[0]
    expect(code.userId).toBe(pending.id)
    expect(emailService.send).toHaveBeenCalledWith(
      pending.email,
      expect.any(String),
      expect.any(String),
    )
    expect(result.message).toContain('pendiente')
  })

  it.each(['active', 'deactivated'] as const)(
    'rejects an existing %s account',
    async (state) => {
      const { handler, request, codeRepo } = setup(userIn(state))

      await expect(handler.handle(request)).rejects.toMatchObject({
        code: 'User.AlreadyExists',
      })
      expect(codeRepo.insert).not.toHaveBeenCalled()
    },
  )
})
