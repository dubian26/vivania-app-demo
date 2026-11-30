import { GetRoleHandler } from '@/application/role/get-role.handler'
import { GetRoleQuery } from '@/application/role/get-role.query'
import { UpdateRoleCommand } from '@/application/role/update-role.command'
import { UpdateRoleHandler } from '@/application/role/update-role.handler'
import { Role } from '@/domain/role/role'
import { RoleRepository } from '@/domain/role/role-repository'
import { createTestContext, permission } from '../test-context'

const ROLE_ID = '5b0c3a2e-9f7d-4f6a-8e21-0c4d3b2a1f00'

describe('Role endpoints authorization', () => {
  const context = createTestContext()

  function setup() {
    const role = Role.create({ id: ROLE_ID, name: 'Editor', description: null })
    const repository = {
      findById: jest.fn().mockResolvedValue(role),
      findByName: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const repo = repository as unknown as RoleRepository
    const getRole = new GetRoleHandler(
      repo,
      context.validator,
      context.authService,
    )
    const updateRole = new UpdateRoleHandler(
      context.validator,
      repo,
      context.authService,
    )
    return { getRole, updateRole, repository, role }
  }

  it('returns the role with /roles/acceso', async () => {
    const { getRole, role } = setup()
    const permissions = [permission('/roles/acceso')]
    const work = () => getRole.handle(new GetRoleQuery(ROLE_ID))

    const result = await context.run({ permissions }, work)
    expect(result).toEqual(role.toResult())
  })

  it('rejects reading a role without /roles/acceso', async () => {
    const { getRole, repository } = setup()
    const work = () => getRole.handle(new GetRoleQuery(ROLE_ID))

    await expect(context.run({ permissions: [] }, work))
      .rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.findById).not.toHaveBeenCalled()
  })

  it('updates the role with /roles/editar', async () => {
    const { updateRole, repository } = setup()
    const permissions = [permission('/roles/editar')]
    const command = new UpdateRoleCommand({ id: ROLE_ID, name: 'Revisor' })
    const work = () => updateRole.handle(command)

    await expect(context.run({ permissions }, work))
      .resolves.toMatchObject({ id: ROLE_ID })
    expect(repository.update).toHaveBeenCalled()
  })

  it('rejects updating a role with read-only access', async () => {
    const { updateRole, repository } = setup()
    const permissions = [permission('/roles/acceso')]
    const command = new UpdateRoleCommand({ id: ROLE_ID, name: 'Revisor' })
    const work = () => updateRole.handle(command)

    await expect(context.run({ permissions }, work))
      .rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.update).not.toHaveBeenCalled()
  })
})
