import { GoogleLoginUserCommand } from '@/application/user/google-login-user.command'
import { GoogleLoginUserHandler } from '@/application/user/google-login-user.handler'
import { LoginUserQuery } from '@/application/user/login-user.query'
import { LoginUserHandler } from '@/application/user/login-user.handler'
import { SessionUserService } from '@/application/user/session-user.service'
import { VerifyUserCommand } from '@/application/user/verify-user.command'
import { VerifyUserHandler } from '@/application/user/verify-user.handler'
import { OauthTokenVerifier } from '@/base/contracts/oauth-token-verifier'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RoleRepository } from '@/domain/role/role-repository'
import { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'

type Status = 'active' | 'inactive' | 'pending'

const PASSWORD = 'Secure1!'

function buildUser(status: Status) {
  const user = User.create({
    id: 'user-id',
    email: 'paula@example.com',
    password: 'password-hash',
    firstName: 'Paula',
    lastName: 'Jimenez',
    roleId: 'role-id',
  })
  if (status === 'pending') return user

  user.verifyEmail()
  user.activate()
  if (status === 'inactive') user.setActive(false)
  return user
}

const validator = {
  parse: (schema: { parse: (value: unknown) => unknown }, value: unknown) =>
    schema.parse(value),
} as unknown as Validator

function userRepoFor(user: User) {
  const repo = {
    findByEmail: jest.fn().mockResolvedValue(user),
    findById: jest.fn().mockResolvedValue(user),
    update: jest.fn().mockResolvedValue(undefined),
  }
  return repo as unknown as UserRepository
}

function login(status: Status) {
  const user = buildUser(status)
  const hasher = { compare: jest.fn().mockResolvedValue(true) }
  const handler = new LoginUserHandler(
    validator,
    userRepoFor(user),
    hasher as unknown as PasswordHasher,
  )
  const query = new LoginUserQuery({ email: user.email, password: PASSWORD })
  return handler.handle(query)
}

function googleLogin(status: Status) {
  const user = buildUser(status)
  const verifier: OauthTokenVerifier = {
    verify: jest.fn().mockResolvedValue({ email: user.email }),
  }
  const handler = new GoogleLoginUserHandler(
    validator,
    userRepoFor(user),
    {} as RoleRepository,
    verifier,
  )
  const command = new GoogleLoginUserCommand({ token: 'google-token' })
  return handler.handle(command)
}

describe('Inactive users cannot open a session', () => {
  it('rejects the password login of an inactive user', async () => {
    const attempt = login('inactive')
    await expect(attempt).rejects.toMatchObject({ code: 'User.Inactive' })
  })

  it('keeps EmailNotVerified for accounts pending activation', async () => {
    const attempt = login('pending')
    const expected = { code: 'User.EmailNotVerified' }
    await expect(attempt).rejects.toMatchObject(expected)
  })

  it('lets active users log in', async () => {
    const userInfo = await login('active')
    expect(userInfo.id).toBe('user-id')
  })

  it('rejects the Google login of an inactive user', async () => {
    const attempt = googleLogin('inactive')
    await expect(attempt).rejects.toMatchObject({ code: 'User.Inactive' })
  })

  it('rejects the Google login of a pending account', async () => {
    const attempt = googleLogin('pending')
    const expected = { code: 'User.EmailNotVerified' }
    await expect(attempt).rejects.toMatchObject(expected)
  })

  it('rejects password recovery before consuming the OTP', async () => {
    const user = buildUser('inactive')
    const codeRepo = { findByCode: jest.fn() }
    const handler = new VerifyUserHandler(
      validator,
      userRepoFor(user),
      codeRepo as unknown as VerifyCodeRepository,
      {} as TxManager,
      {} as PasswordHasher,
    )
    const command = new VerifyUserCommand({
      email: user.email,
      code: '123456',
      purpose: 'RECUPERACION',
    })

    const attempt = handler.handle(command)
    await expect(attempt).rejects.toMatchObject({ code: 'User.Inactive' })
    expect(codeRepo.findByCode).not.toHaveBeenCalled()
  })

  it('ends the session of a user deactivated after login', async () => {
    const service = new SessionUserService(userRepoFor(buildUser('inactive')))
    const attempt = service.ensureActive('user-id')
    await expect(attempt).rejects.toMatchObject({ code: 'User.Inactive' })
  })

  it('keeps the session of an active user', async () => {
    const service = new SessionUserService(userRepoFor(buildUser('active')))
    await expect(service.ensureActive('user-id')).resolves.toBeUndefined()
  })
})
