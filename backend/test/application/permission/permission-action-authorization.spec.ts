import { CreatePermissionCommand } from '@/application/permission/create-permission.command'
import { CreatePermissionHandler } from '@/application/permission/create-permission.handler'
import { DeletePermissionCommand } from '@/application/permission/delete-permission.command'
import { DeletePermissionHandler } from '@/application/permission/delete-permission.handler'
import { SaveRolePermissionsCommand } from '@/application/permission/save-role-permissions.command'
import { SaveRolePermissionsHandler } from '@/application/permission/save-role-permissions.handler'
import { UpdatePermissionCommand } from '@/application/permission/update-permission.command'
import { UpdatePermissionHandler } from '@/application/permission/update-permission.handler'
import { Validator } from '@/base/contracts/validator'
import { BaseError } from '@/base/errors/base-error'
import { PermissionModel } from '@/base/models/permission-model'
import { AuthService } from '@/base/util/auth-service'
import { ContextStorage } from '@/base/util/context-storage'
import { Permission } from '@/domain/permission/permission'
import { PermissionRepository } from '@/domain/permission/permission-repository'
import { RoleRepository } from '@/domain/role/role-repository'

describe('Permission sub-action authorization', () => {
  const actions = [
    ['save', '/roles/permisos/guardar'],
    ['create', '/roles/permisos/editar-arbol'],
    ['update', '/roles/permisos/editar-arbol'],
    ['delete', '/roles/permisos/editar-arbol'],
  ] as const

  function setup(action: typeof actions[number][0]) {
    const context = new ContextStorage()
    const auth = new AuthService(context)
    const input = { path: '/example', title: 'Example', type: 'ACTION' as const }
    const permission = Permission.create({ id: 'permission-id', ...input })
    const repository = {
      findById: jest.fn().mockResolvedValue(permission),
      countChildren: jest.fn().mockResolvedValue(0),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      saveRolePermissions: jest.fn().mockResolvedValue(undefined),
    }
    const repo = repository as unknown as PermissionRepository
    const roles = { findById: jest.fn().mockResolvedValue({ id: 'role-id' }) }
    const validator = {
      parse: jest.fn((_schema: unknown, value: unknown) => value),
    }
    const validation = validator as unknown as Validator
    const run = () => {
      switch (action) {
        case 'save':
          return new SaveRolePermissionsHandler(validation, repo, roles as unknown as RoleRepository, auth)
            .handle(new SaveRolePermissionsCommand({ roleId: 'role-id', permissionIds: [] }))
        case 'create':
          return new CreatePermissionHandler(validation, repo, auth)
            .handle(new CreatePermissionCommand(input))
        case 'update':
          return new UpdatePermissionHandler(validation, repo, auth)
            .handle(new UpdatePermissionCommand({ id: permission.id, ...input }))
        case 'delete':
          return new DeletePermissionHandler(repo, validation, auth)
            .handle(new DeletePermissionCommand(permission.id))
      }
    }
    const withPermissions = (paths: string[], active = true) => context.run({
      userInfo: undefined,
      permissions: paths.map(path => ({ path, active })) as PermissionModel[],
    }, run)

    return { withPermissions, validator, repository }
  }

  describe.each(actions)('%s requires %s', (action, requiredPath) => {
    it('allows the assigned sub-action without its indeterminate parent', async () => {
      const { withPermissions, repository } = setup(action)
      await expect(withPermissions([requiredPath])).resolves.toBeDefined()
      const mutation = action === 'save' ? 'saveRolePermissions' : action === 'create' ? 'insert' : action
      expect(repository[mutation]).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['parent only', ['/roles/permisos']],
      ['access only', ['/roles/permisos/acceso']],
      ['different sub-action', [requiredPath.endsWith('/guardar')
        ? '/roles/permisos/editar-arbol' : '/roles/permisos/guardar']],
      ['no permissions', []],
    ])('denies %s before validation or writes', async (_label, paths) => {
      const { withPermissions, validator, repository } = setup(action)
      await expect(withPermissions(paths)).rejects.toEqual(BaseError.NoAutorizado())
      expect(validator.parse).not.toHaveBeenCalled()
      expect(repository.insert).not.toHaveBeenCalled()
      expect(repository.update).not.toHaveBeenCalled()
      expect(repository.delete).not.toHaveBeenCalled()
      expect(repository.saveRolePermissions).not.toHaveBeenCalled()
    })

    it('denies inactive sub-actions', async () => {
      const { withPermissions } = setup(action)
      await expect(withPermissions([requiredPath], false)).rejects.toEqual(BaseError.NoAutorizado())
    })
  })
})
