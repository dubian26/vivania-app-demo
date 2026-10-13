import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { PrismaPermissionRepository } from '@/infrastructure/repositories/prisma-permission-repository'

describe('PrismaPermissionRepository role assignments', () => {
  const catalog = [
    { id: 'admin', parentId: null },
    { id: 'roles', parentId: 'admin' },
    { id: 'users', parentId: 'admin' },
    { id: 'manage', parentId: 'roles' },
    { id: 'access', parentId: 'manage' },
    { id: 'save', parentId: 'manage' },
    { id: 'edit-tree', parentId: 'manage' },
  ]

  function setup(records = catalog) {
    const rolePermissions = {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      upsert: jest.fn().mockResolvedValue({}),
    }
    const permissions = { findMany: jest.fn().mockResolvedValue(records) }
    const context = {
      client: jest.fn(() => ({ permissions, rolePermissions })),
      runInTransaction: jest.fn((work: () => Promise<void>) => work()),
    }
    const repository = new PrismaPermissionRepository(context as unknown as PrismaDbContext)
    const savedIds = () => rolePermissions.upsert.mock.calls.map(
      ([args]) => (args as { create: { permissionId: string } }).create.permissionId,
    ).sort()
    return { repository, rolePermissions, context, savedIds }
  }

  it('persists all MENU and ACTION ancestors without granting sibling sub-actions', async () => {
    const { repository, savedIds, context } = setup()
    await repository.saveRolePermissions('manager', ['access'])
    expect(savedIds()).toEqual(['access', 'admin', 'manage', 'roles'])
    expect(context.runInTransaction).toHaveBeenCalledTimes(1)
  })

  it('deduplicates shared ancestors and submitted IDs', async () => {
    const { repository, savedIds } = setup()
    await repository.saveRolePermissions('manager', ['access', 'users', 'roles', 'access'])
    expect(savedIds()).toEqual(['access', 'admin', 'manage', 'roles', 'users'])
  })

  it('does not select descendants when only a parent is submitted', async () => {
    const { repository, savedIds } = setup()
    await repository.saveRolePermissions('manager', ['roles'])
    expect(savedIds()).toEqual(['admin', 'roles'])
  })

  it('removes all previous assignments, including ancestors, when selection is empty', async () => {
    const { repository, rolePermissions, savedIds } = setup()
    await repository.saveRolePermissions('manager', [])
    expect(rolePermissions.updateMany).toHaveBeenCalledWith({
      where: { roleId: 'manager' }, data: { active: false },
    })
    expect(savedIds()).toEqual([])
  })

  it('reactivates existing ancestor assignments on save', async () => {
    const { repository, rolePermissions } = setup()
    await repository.saveRolePermissions('manager', ['access'])
    expect(rolePermissions.upsert).toHaveBeenCalledWith({
      where: { roleId_permissionId: { roleId: 'manager', permissionId: 'admin' } },
      update: { active: true },
      create: { roleId: 'manager', permissionId: 'admin', active: true },
    })
  })

  it('terminates even if the catalog has a cyclic parent relationship', async () => {
    const { repository, savedIds } = setup([
      { id: 'first', parentId: 'second' }, { id: 'second', parentId: 'first' },
    ])
    await repository.saveRolePermissions('manager', ['first'])
    expect(savedIds()).toEqual(['first', 'second'])
  })
})
