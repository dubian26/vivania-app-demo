import { Validator } from '@/base/contracts/validator'
import type { PermissionModel } from '@/base/models/permission-model'
import { AuthService } from '@/base/util/auth-service'
import { ContextStorage, type ContextModel } from '@/base/util/context-storage'

export const permission = (path: string, id = path): PermissionModel => ({
  id,
  path,
  title: path,
  type: 'ACTION',
  icon: null,
  order: 0,
  active: true,
  parentId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
})

export const userInfo = {
  id: 'user-id',
  email: 'user@example.com',
  firstName: 'Ana',
  lastName: 'Pérez',
  roleId: 'platform-role',
}

/**
 * Real AuthService over a real ContextStorage, plus a pass-through
 * validator.
 */
export function createTestContext() {
  const contextStorage = new ContextStorage()
  const authService = new AuthService(contextStorage)
  const validator = {
    parse: (schema: { parse: (value: unknown) => unknown }, value: unknown) =>
      schema.parse(value),
  } as unknown as Validator

  const run = <T>(context: Partial<ContextModel>, work: () => Promise<T>) =>
    contextStorage.run(
      {
        userInfo,
        permissions: [],
        condominiumId: null,
        ...context,
      },
      work,
    )

  return { contextStorage, authService, validator, run }
}
