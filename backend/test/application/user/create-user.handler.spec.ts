import { CreateUserCommand } from '@/application/user/create-user.command'
import { CreateUserHandler } from '@/application/user/create-user.handler'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { TxManager } from '@/base/contracts/tx-manager'
import { Role, type RoleScope } from '@/domain/role/role'
import { RoleRepository } from '@/domain/role/role-repository'
import type { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'
import { createTestContext, permission } from '../test-context'

const ROLE_ID = '6f1c2f1e-8c1a-4c55-9d7e-3d3e1b2a4c11'

describe('CreateUserHandler platform role', () => {
  function setup(scope: RoleScope = 'PLATFORM') {
    const ctx = createTestContext()
    const userRepo = {
      findByEmail: jest.fn().mockResolvedValue(null),
      insert: jest.fn().mockResolvedValue(undefined),
    }
    const role = Role.create({
      id: ROLE_ID,
      name: 'Rol',
      description: null,
      scope,
    })
    const roleRepo = { findById: jest.fn().mockResolvedValue(role) }
    const handler = new CreateUserHandler(
      ctx.validator,
      userRepo as unknown as UserRepository,
      roleRepo as unknown as RoleRepository,
      { insert: jest.fn() } as unknown as VerifyCodeRepository,
      { hash: jest.fn().mockResolvedValue('h') } as unknown as PasswordHasher,
      {
        run: jest.fn(async (work: () => Promise<unknown>) => work()),
      } as unknown as TxManager,
      { send: jest.fn() },
      ctx.authService,
    )
    const allowed = { permissions: [permission('/usuarios/nuevo')] }
    const input = {
      email: 'staff@example.com',
      firstName: 'Ana',
      lastName: 'Pérez',
    }
    return { ...ctx, handler, userRepo, allowed, input }
  }

  it('creates a user without platform role', async () => {
    const { handler, run, userRepo, allowed, input } = setup()

    await run(allowed, () => handler.handle(new CreateUserCommand(input)))

    const user = (userRepo.insert.mock.calls[0] as User[])[0]
    expect(user.roleId).toBeNull()
  })

  it('assigns a platform role', async () => {
    const { handler, run, userRepo, allowed, input } = setup()
    const request = new CreateUserCommand({ ...input, roleId: ROLE_ID })

    await run(allowed, () => handler.handle(request))

    const user = (userRepo.insert.mock.calls[0] as User[])[0]
    expect(user.roleId).toBe(ROLE_ID)
  })

  it('rejects a condominium role as platform role', async () => {
    const { handler, run, userRepo, allowed, input } = setup('CONDOMINIUM')
    const request = new CreateUserCommand({ ...input, roleId: ROLE_ID })

    await expect(
      run(allowed, () => handler.handle(request)),
    ).rejects.toMatchObject({ code: 'Role.NotPlatform' })
    expect(userRepo.insert).not.toHaveBeenCalled()
  })
})
