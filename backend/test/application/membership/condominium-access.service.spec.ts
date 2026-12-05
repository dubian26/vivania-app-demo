import { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import { Condominium } from '@/domain/condominium/condominium'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { Membership } from '@/domain/membership/membership'
import type { MembershipRepository } from '@/domain/membership/membership-repository'
import { Permission } from '@/domain/permission/permission'
import type { PermissionRepository } from '@/domain/permission/permission-repository'
import { User } from '@/domain/user/user'
import type { UserRepository } from '@/domain/user/user-repository'
import { userInfo } from '../test-context'

const perm = (id: string, path: string) =>
  Permission.create({
    id,
    path,
    title: path,
    type: 'ACTION',
    icon: null,
    order: 0,
    active: true,
    parentId: null,
  })

describe('CondominiumAccessService', () => {
  function setup() {
    const condominium = Condominium.create({
      id: 'condo-1',
      name: 'Los Almendros',
      taxId: '900123456-1',
      address: 'Calle 1',
      city: 'Bogotá',
      phone: null,
      email: null,
    })
    const membership = Membership.create({
      id: 'm-1',
      userId: userInfo.id,
      condominiumId: 'condo-1',
      roleId: 'condo-admin-role',
    })
    const condominiumRepo = {
      findById: jest.fn().mockResolvedValue(condominium),
      listActive: jest.fn().mockResolvedValue([condominium]),
    }
    const membershipRepo = {
      findByUserAndCondominium: jest.fn().mockResolvedValue(membership),
      listActiveByUser: jest.fn().mockResolvedValue([]),
    }
    const permissionRepo = {
      listByRole: jest.fn((roleId: string) =>
        Promise.resolve(
          roleId === 'platform-role'
            ? [perm('p-dash', '/dashboard/acceso')]
            : [
                perm('p-dash', '/dashboard/acceso'),
                perm('p-units', '/unidades/acceso'),
              ],
        ),
      ),
    }
    const user = User.fromDB({
      id: userInfo.id,
      email: userInfo.email,
      password: 'hash',
      firstName: 'Nuevo',
      lastName: 'Nombre',
      roleId: 'platform-role',
      roleName: 'Administrador',
      active: true,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    const userRepo = { findById: jest.fn().mockResolvedValue(user) }
    const service = new CondominiumAccessService(
      condominiumRepo as unknown as CondominiumRepository,
      membershipRepo as unknown as MembershipRepository,
      permissionRepo as unknown as PermissionRepository,
      userRepo as unknown as UserRepository,
    )
    return {
      service,
      condominium,
      membership,
      condominiumRepo,
      membershipRepo,
      permissionRepo,
      user,
      userRepo,
    }
  }

  it('reads the current account and keeps the token condominium', async () => {
    const { service } = setup()
    const token = { ...userInfo, firstName: 'Viejo', condominiumId: 'c-1' }

    const result = await service.currentUser(token)

    expect(result.firstName).toBe('Nuevo')
    expect(result.roleId).toBe('platform-role')
    expect(result.condominiumId).toBe('c-1')
  })

  it('ends the session of a deactivated account', async () => {
    const { service, user } = setup()
    user.setActive(false)

    await expect(service.currentUser(userInfo)).rejects.toMatchObject({
      code: 'Auth.UserInactive',
      type: 'token_expired',
    })
  })

  it('ends the session of a deleted account', async () => {
    const { service, userRepo } = setup()
    userRepo.findById.mockResolvedValue(null)

    await expect(service.currentUser(userInfo)).rejects.toMatchObject({
      code: 'Auth.UserInactive',
    })
  })

  it('grants only membership permissions without platform role', async () => {
    const { service, permissionRepo } = setup()
    const resident = { ...userInfo, roleId: null, condominiumId: 'condo-1' }

    const result = await service.resolveContext(resident)

    expect(permissionRepo.listByRole).toHaveBeenCalledTimes(1)
    expect(permissionRepo.listByRole).toHaveBeenCalledWith('condo-admin-role')
    expect(result.condominiumId).toBe('condo-1')
    expect(result.permissions.map((p) => p.path)).toEqual([
      '/dashboard/acceso',
      '/unidades/acceso',
    ])
  })

  it('returns platform permissions without a condominium', async () => {
    const { service, membershipRepo } = setup()
    const result = await service.resolveContext(userInfo)

    expect(result.condominiumId).toBeNull()
    expect(result.permissions.map((p) => p.path)).toEqual(['/dashboard/acceso'])
    expect(membershipRepo.findByUserAndCondominium).not.toHaveBeenCalled()
  })

  it('merges the membership role permissions without duplicates', async () => {
    const { service } = setup()
    const result = await service.resolveContext({
      ...userInfo,
      condominiumId: 'condo-1',
    })

    expect(result.condominiumId).toBe('condo-1')
    expect(result.permissions.map((p) => p.path).sort()).toEqual([
      '/dashboard/acceso',
      '/unidades/acceso',
    ])
  })

  it('drops the condominium when the membership was revoked', async () => {
    const { service, membership } = setup()
    membership.setActive(false)

    const result = await service.resolveContext({
      ...userInfo,
      condominiumId: 'condo-1',
    })

    expect(result.condominiumId).toBeNull()
    expect(result.permissions.map((p) => p.path)).toEqual(['/dashboard/acceso'])
  })

  it('denies an inactive condominium even with a membership', async () => {
    const { service, condominium } = setup()
    condominium.deactivate()

    await expect(
      service.resolveAccess(userInfo.id, 'condo-1', []),
    ).resolves.toBeNull()
  })

  it('lets a platform administrator enter without membership', async () => {
    const { service, membershipRepo } = setup()
    membershipRepo.findByUserAndCondominium.mockResolvedValue(null)

    const access = await service.resolveAccess(userInfo.id, 'condo-1', [
      perm('p-admin', '/copropiedades/acceso').toResult(),
    ])

    expect(access?.condominium.id).toBe('condo-1')
    expect(access?.roleId).toBeNull()
  })

  it('auto-selects the only condominium of the user', async () => {
    const { service, membershipRepo } = setup()
    membershipRepo.listActiveByUser.mockResolvedValue([
      { condominiumId: 'condo-1', condominiumName: 'Los Almendros' },
    ])

    await expect(service.withDefaultCondominium(userInfo)).resolves.toEqual(
      expect.objectContaining({
        condominiumId: 'condo-1',
        condominiumName: 'Los Almendros',
      }),
    )
  })

  it('leaves the selection empty with several memberships', async () => {
    const { service, membershipRepo } = setup()
    membershipRepo.listActiveByUser.mockResolvedValue([
      { condominiumId: 'condo-1', condominiumName: 'A' },
      { condominiumId: 'condo-2', condominiumName: 'B' },
    ])

    await expect(service.withDefaultCondominium(userInfo)).resolves.toEqual(
      expect.objectContaining({
        condominiumId: null,
      }),
    )
  })
})
