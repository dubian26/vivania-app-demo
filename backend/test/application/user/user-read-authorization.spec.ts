import { GetUserByEmailHandler } from '@/application/user/get-user-by-email.handler'
import { GetUserByEmailQuery } from '@/application/user/get-user-by-email.query'
import { GetUserHandler } from '@/application/user/get-user.handler'
import { GetUserQuery } from '@/application/user/get-user.query'
import { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'
import { createTestContext, permission } from '../test-context'

const USER_ID = '7f1d8a46-2f51-4c39-9d43-2a3f0f7b1c01'
const EMAIL = 'ana@example.com'

describe('User read endpoints authorization (/usuarios/acceso)', () => {
  const context = createTestContext()
  const allowed = [permission('/usuarios/acceso')]

  function setup() {
    const user = User.create({
      id: USER_ID,
      email: EMAIL,
      password: 'private-hash',
      firstName: 'Ana',
      lastName: 'Perez',
      roleId: 'role-id',
    })
    const repository = {
      findById: jest.fn().mockResolvedValue(user),
      findByEmail: jest.fn().mockResolvedValue(user),
    }
    const repo = repository as unknown as UserRepository
    const byId = new GetUserHandler(
      repo,
      context.validator,
      context.authService,
    )
    const byEmail = new GetUserByEmailHandler(
      context.validator,
      repo,
      context.authService,
    )
    return { byId, byEmail, repository, user }
  }

  it('returns the user by id with the access permission', async () => {
    const { byId, user } = setup()
    const work = () => byId.handle(new GetUserQuery(USER_ID))

    const result = await context.run({ permissions: allowed }, work)
    expect(result).toEqual(user.toResult())
  })

  it('rejects the lookup by id without the access permission', async () => {
    const { byId, repository } = setup()
    const work = () => byId.handle(new GetUserQuery(USER_ID))

    await expect(context.run({ permissions: [] }, work))
      .rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.findById).not.toHaveBeenCalled()
  })

  it('returns the user by email with the access permission', async () => {
    const { byEmail, user } = setup()
    const query = new GetUserByEmailQuery({ email: EMAIL })
    const work = () => byEmail.handle(query)

    const result = await context.run({ permissions: allowed }, work)
    expect(result).toEqual(user.toResult())
  })

  it('rejects the lookup by email without the access permission', async () => {
    const { byEmail, repository } = setup()
    const query = new GetUserByEmailQuery({ email: EMAIL })
    const work = () => byEmail.handle(query)

    await expect(context.run({ permissions: [] }, work))
      .rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.findByEmail).not.toHaveBeenCalled()
  })
})
