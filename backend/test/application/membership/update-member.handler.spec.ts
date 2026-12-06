import { UpdateMemberCommand } from '@/application/membership/update-member.command'
import { UpdateMemberHandler } from '@/application/membership/update-member.handler'
import { Membership } from '@/domain/membership/membership'
import type { MembershipRepository } from '@/domain/membership/membership-repository'
import type { RoleRepository } from '@/domain/role/role-repository'
import { createTestContext, permission } from '../test-context'

const CONDO_ID = '3c9e1f2a-4b5d-4e6f-8a7b-9c0d1e2f3a4b'
const OTHER_CONDO_ID = '5d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f8a'
const MEMBERSHIP_ID = '8b7a6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d'

describe('UpdateMemberHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const membership = Membership.create({
      id: MEMBERSHIP_ID,
      userId: 'user-2',
      condominiumId: CONDO_ID,
      roleId: 'role-owner',
    })
    const membershipRepo = {
      findById: jest.fn().mockResolvedValue(membership),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const roleRepo = { findById: jest.fn() }
    const handler = new UpdateMemberHandler(
      ctx.validator,
      ctx.authService,
      membershipRepo as unknown as MembershipRepository,
      roleRepo as unknown as RoleRepository,
    )
    const allowed = { permissions: [permission('/copropiedades/miembros')] }
    return { ...ctx, handler, membership, membershipRepo, allowed }
  }

  const command = (active: boolean, condominiumId = CONDO_ID) =>
    new UpdateMemberCommand({
      condominiumId,
      membershipId: MEMBERSHIP_ID,
      active,
    })

  it('deactivates a member and keeps the role', async () => {
    const { handler, run, membership, membershipRepo, allowed } = setup()

    const result = await run(allowed, () => handler.handle(command(false)))

    expect(membership.active).toBe(false)
    expect(membership.roleId).toBe('role-owner')
    expect(membershipRepo.update).toHaveBeenCalledWith(membership)
    expect(result.message).toContain('inactivado')
  })

  it('reactivates an inactive member', async () => {
    const { handler, run, membership, allowed } = setup()
    membership.setActive(false)

    const result = await run(allowed, () => handler.handle(command(true)))

    expect(membership.active).toBe(true)
    expect(result.message).toContain('reactivado')
  })

  it('does not reach a membership of another condominium', async () => {
    const { handler, run, membershipRepo, allowed } = setup()

    await expect(
      run(allowed, () => handler.handle(command(false, OTHER_CONDO_ID))),
    ).rejects.toMatchObject({ code: 'Membership.NotExists' })
    expect(membershipRepo.update).not.toHaveBeenCalled()
  })

  it('requires the members permission', async () => {
    const { handler, run, membershipRepo } = setup()

    await expect(
      run({ permissions: [] }, () => handler.handle(command(false))),
    ).rejects.toBeDefined()
    expect(membershipRepo.update).not.toHaveBeenCalled()
  })
})
