import { AddResidentCommand } from '@/application/unit/add-resident.command'
import { AddResidentHandler } from '@/application/unit/add-resident.handler'
import type { UserInvitationService } from '@/application/user/user-invitation.service'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { Membership } from '@/domain/membership/membership'
import type { MembershipRepository } from '@/domain/membership/membership-repository'
import { Role } from '@/domain/role/role'
import type { RoleRepository } from '@/domain/role/role-repository'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import { createTestContext, permission } from '../test-context'

const UNIT_ID = '0f8b5a3c-2d4e-4f6a-8b9c-1d2e3f4a5b6c'

describe('AddResidentHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const unit = Unit.create({
      id: UNIT_ID,
      condominiumId: 'condo-1',
      type: 'APARTMENT',
      tower: '',
      number: '101',
      area: null,
      coefficient: 1,
    })
    const unitRepo = {
      findById: jest.fn().mockResolvedValue(unit),
      findCurrentResidentByUser: jest.fn().mockResolvedValue(null),
      insertResident: jest.fn().mockResolvedValue(undefined),
    }
    const membershipRepo = {
      findByUserAndCondominium: jest.fn().mockResolvedValue(null),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const roleRepo = {
      findByName: jest.fn((name: string) =>
        Promise.resolve(
          Role.create({
            id: `role-${name}`,
            name,
            description: null,
            scope: 'CONDOMINIUM',
          }),
        ),
      ),
    }
    const invitation = {
      findOrInvite: jest.fn().mockResolvedValue({
        user: { id: 'user-2' },
        invited: true,
        emailSent: true,
      }),
      notifyAdded: jest.fn().mockResolvedValue(true),
    }
    const condominiumRepo = {
      findById: jest.fn().mockResolvedValue({ name: 'Los Almendros' }),
    }
    const handler = new AddResidentHandler(
      ctx.validator,
      ctx.authService,
      unitRepo as unknown as UnitRepository,
      membershipRepo as unknown as MembershipRepository,
      roleRepo as unknown as RoleRepository,
      invitation as unknown as UserInvitationService,
      condominiumRepo as unknown as CondominiumRepository,
    )
    const allowed = {
      permissions: [permission('/unidades/residentes')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, unitRepo, membershipRepo, invitation, allowed }
  }

  const input = {
    unitId: UNIT_ID,
    email: 'nuevo@example.com',
    relation: 'OWNER' as const,
    firstName: 'Laura',
    lastName: 'Gómez',
  }

  it('links a new owner and grants the Propietario role', async () => {
    const { handler, run, unitRepo, membershipRepo, allowed } = setup()

    const result = await run(allowed, () =>
      handler.handle(new AddResidentCommand(input)),
    )

    expect(unitRepo.findById).toHaveBeenCalledWith('condo-1', UNIT_ID)
    expect(unitRepo.insertResident).toHaveBeenCalledTimes(1)
    const membership = (membershipRepo.insert.mock.calls[0] as Membership[])[0]
    expect(membership.roleId).toBe(`role-${Role.PROPIETARIO}`)
    expect(membership.condominiumId).toBe('condo-1')
    expect(result.message).toContain('invitación')
  })

  it('reactivates an inactive membership', async () => {
    const { handler, run, membershipRepo, allowed } = setup()
    const membership = Membership.create({
      id: 'm-1',
      userId: 'user-2',
      condominiumId: 'condo-1',
      roleId: 'role-x',
    })
    membership.setActive(false)
    membershipRepo.findByUserAndCondominium.mockResolvedValue(membership)

    await run(allowed, () =>
      handler.handle(new AddResidentCommand({ ...input, relation: 'TENANT' })),
    )

    expect(membershipRepo.insert).not.toHaveBeenCalled()
    expect(membership.active).toBe(true)
  })

  it('keeps an assembly role when the member gets a unit', async () => {
    const { handler, run, membershipRepo, allowed } = setup()
    const membership = Membership.create({
      id: 'm-1',
      userId: 'user-2',
      condominiumId: 'condo-1',
      roleId: `role-${Role.OPERADOR_MESA}`,
    })
    membershipRepo.findByUserAndCondominium.mockResolvedValue(membership)

    await run(allowed, () => handler.handle(new AddResidentCommand(input)))

    expect(membershipRepo.insert).not.toHaveBeenCalled()
    expect(membershipRepo.update).not.toHaveBeenCalled()
    expect(membership.roleId).toBe(`role-${Role.OPERADOR_MESA}`)
  })

  it('notifies an existing account that enters the condominium', async () => {
    const { handler, run, invitation, allowed } = setup()
    const existing = { id: 'user-2', email: 'ya@example.com' }
    invitation.findOrInvite.mockResolvedValue({
      user: existing,
      invited: false,
      emailSent: false,
    })

    await run(allowed, () => handler.handle(new AddResidentCommand(input)))

    expect(invitation.notifyAdded).toHaveBeenCalledWith(
      existing,
      'Los Almendros',
    )
  })

  it('does not notify when the person already had access', async () => {
    const { handler, run, invitation, membershipRepo, allowed } = setup()
    invitation.findOrInvite.mockResolvedValue({
      user: { id: 'user-2' },
      invited: false,
      emailSent: false,
    })
    membershipRepo.findByUserAndCondominium.mockResolvedValue(
      Membership.create({
        id: 'm-1',
        userId: 'user-2',
        condominiumId: 'condo-1',
        roleId: 'role-x',
      }),
    )

    await run(allowed, () => handler.handle(new AddResidentCommand(input)))

    expect(invitation.notifyAdded).not.toHaveBeenCalled()
  })

  it('does not reach units of another condominium', async () => {
    const { handler, run, unitRepo, invitation, allowed } = setup()
    unitRepo.findById.mockResolvedValue(null)

    await expect(
      run(allowed, () => handler.handle(new AddResidentCommand(input))),
    ).rejects.toMatchObject({ code: 'Unit.NotExists' })
    expect(invitation.findOrInvite).not.toHaveBeenCalled()
  })

  it('rejects a person already linked to the unit', async () => {
    const { handler, run, unitRepo, allowed } = setup()
    unitRepo.findCurrentResidentByUser.mockResolvedValue({ id: 'r-1' })

    await expect(
      run(allowed, () => handler.handle(new AddResidentCommand(input))),
    ).rejects.toMatchObject({ code: 'Unit.ResidentAlreadyExists' })
  })
})
