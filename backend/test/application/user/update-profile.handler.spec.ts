import { UpdateProfileCommand } from '@/application/user/update-profile.command'
import { UpdateProfileHandler } from '@/application/user/update-profile.handler'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { Validator } from '@/base/contracts/validator'
import { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'

describe('UpdateProfileHandler', () => {
  const userId = '00000000-0000-4000-8000-000000000001'
  let user: User
  const findById = jest.fn()
  const update = jest.fn()
  const hash = jest.fn()
  const validator = { parse: (schema: { parse: (input: unknown) => unknown }, input: unknown) => schema.parse(input) }
  const handler = new UpdateProfileHandler(
    validator as unknown as Validator,
    { findById, update } as unknown as UserRepository,
    { hash } as unknown as PasswordHasher,
  )

  beforeEach(() => {
    jest.clearAllMocks()
    user = User.fromDB({
      id: userId, email: 'user@example.com', password: 'old-hash',
      firstName: 'Dubian', lastName: 'Sepulveda', roleId: 'role-id',
      roleName: 'Cliente', active: true, emailVerified: true,
      createdAt: new Date(), updatedAt: new Date(),
    })
    findById.mockResolvedValue(user)
    update.mockResolvedValue(undefined)
    hash.mockResolvedValue('new-hash')
  })

  it('returns updated session data without exposing the password', async () => {
    const result = await handler.handle(new UpdateProfileCommand(userId, { firstName: 'Daniel' }))
    expect(findById).toHaveBeenCalledWith(userId)
    expect(update).toHaveBeenCalledWith(user)
    expect(result).toEqual({ id: userId, message: 'Perfil actualizado.', userInfo: user.toUserInfo() })
    expect(result.userInfo.firstName).toBe('Daniel')
    expect(result.userInfo).not.toHaveProperty('password')
    expect(hash).not.toHaveBeenCalled()
  })

  it('hashes a new password while preserving unchanged profile fields', async () => {
    const result = await handler.handle(new UpdateProfileCommand(userId, { password: 'Nuevo1!' }))
    expect(hash).toHaveBeenCalledWith('Nuevo1!')
    expect(user.password).toBe('new-hash')
    expect(result.userInfo.firstName).toBe('Dubian')
  })

  it('rejects an empty update', async () => {
    await expect(handler.handle(new UpdateProfileCommand(userId, {}))).rejects.toThrow()
    expect(update).not.toHaveBeenCalled()
  })
})
