import { SearchUsersHandler } from '@/application/user/search-users.handler'
import { SearchUsersQuery } from '@/application/user/search-users.query'
import { Validator } from '@/base/contracts/validator'
import { createTestContext, permission } from '../test-context'
import { User } from '@/domain/user/user'
import { UserRepository } from '@/domain/user/user-repository'

describe('SearchUsersHandler', () => {
  const context = createTestContext()
  const allowed = [permission('/usuarios/acceso')]

  function setup() {
    const user = User.create({
      id: 'user-id', email: 'ana@example.com', password: 'private-hash',
      firstName: 'Ana', lastName: 'Perez', roleId: 'role-id',
    })
    const repository = {
      search: jest.fn().mockResolvedValue([user]),
      totalRows: jest.fn().mockResolvedValue(48),
    }
    const validator = {
      parse: jest.fn((schema: { parse: (value: unknown) => unknown }, value: unknown) => schema.parse(value)),
    }
    const handler = new SearchUsersHandler(
      validator as unknown as Validator,
      repository as unknown as UserRepository,
      context.authService,
    )
    const handle = (query: SearchUsersQuery) => {
      const work = () => handler.handle(query)
      return context.run({ permissions: allowed }, work)
    }
    return { handle, handler, repository, user }
  }

  it('returns the total and public user results for the same search', async () => {
    const { handle, repository, user } = setup()
    const result = await handle(new SearchUsersQuery({ skip: 10, take: 10, search: 'ana' }))

    expect(repository.search).toHaveBeenCalledWith({ skip: 10, take: 10, search: 'ana' })
    expect(repository.totalRows).toHaveBeenCalledWith({ search: 'ana' })
    expect(result).toEqual({ totalRows: 48, data: [user.toResult()] })
    expect(result.data[0]).not.toHaveProperty('password')
  })

  it('returns an empty result when there are no matches', async () => {
    const { handle, repository } = setup()
    repository.search.mockResolvedValue([])
    repository.totalRows.mockResolvedValue(0)

    await expect(handle(new SearchUsersQuery({ skip: 0, take: 10, search: 'missing' })))
      .resolves.toEqual({ totalRows: 0, data: [] })
  })

  it('keeps the full total on the last page', async () => {
    const { handle, repository } = setup()
    repository.totalRows.mockResolvedValue(11)

    const result = await handle(new SearchUsersQuery({ skip: 10, take: 10 }))
    expect(result.totalRows).toBe(11)
    expect(result.data).toHaveLength(1)
    expect(repository.totalRows).toHaveBeenCalledWith({ search: undefined })
  })

  it('validates pagination before calling either repository method', async () => {
    const { handle, repository } = setup()

    await expect(handle(new SearchUsersQuery({ skip: -1, take: 10 }))).rejects.toThrow()
    expect(repository.search).not.toHaveBeenCalled()
    expect(repository.totalRows).not.toHaveBeenCalled()
  })

  it('propagates count failures instead of returning an incorrect total', async () => {
    const { handle, repository } = setup()
    repository.totalRows.mockRejectedValue(new Error('Count failed'))

    await expect(handle(new SearchUsersQuery({ skip: 0, take: 10 })))
      .rejects.toThrow('Count failed')
  })

  it('rejects users without the access permission', async () => {
    const { handler, repository } = setup()
    const query = new SearchUsersQuery({ skip: 0, take: 10 })
    const work = () => handler.handle(query)

    await expect(context.run({ permissions: [] }, work))
      .rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.search).not.toHaveBeenCalled()
  })
})
