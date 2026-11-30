import type { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import { SwitchCondominiumCommand } from '@/application/membership/switch-condominium.command'
import { SwitchCondominiumHandler } from '@/application/membership/switch-condominium.handler'
import { Condominium } from '@/domain/condominium/condominium'
import { createTestContext, userInfo } from '../test-context'

const CONDO_ID = '7b0c8d3e-1f2a-4b5c-9d6e-7f8a9b0c1d2e'

describe('SwitchCondominiumHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const condominium = Condominium.create({
      id: CONDO_ID,
      name: 'Los Almendros',
      taxId: '900123456-1',
      address: 'Calle 1',
      city: 'Bogotá',
      phone: null,
      email: null,
    })
    const accessService = {
      platformPermissions: jest.fn().mockResolvedValue([]),
      resolveAccess: jest
        .fn()
        .mockResolvedValue({ condominium, roleId: 'role' }),
    }
    const handler = new SwitchCondominiumHandler(
      ctx.validator,
      ctx.authService,
      accessService as unknown as CondominiumAccessService,
    )
    return { ...ctx, handler, accessService }
  }

  it('returns the user info with the selected condominium', async () => {
    const { handler, run } = setup()
    const tokenUser = { ...userInfo, iat: 1, exp: 2 }

    const result = await run({ userInfo: tokenUser }, () =>
      handler.handle(new SwitchCondominiumCommand({ condominiumId: CONDO_ID })),
    )

    expect(result).toEqual({
      ...userInfo,
      roleName: undefined,
      condominiumId: CONDO_ID,
      condominiumName: 'Los Almendros',
    })
  })

  it('rejects a condominium the user cannot access', async () => {
    const { handler, run, accessService } = setup()
    accessService.resolveAccess.mockResolvedValue(null)

    await expect(
      run({}, () =>
        handler.handle(
          new SwitchCondominiumCommand({ condominiumId: CONDO_ID }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Condominium.AccessDenied' })
  })

  it('clears the selection with null', async () => {
    const { handler, run, accessService } = setup()

    const result = await run({}, () =>
      handler.handle(new SwitchCondominiumCommand({ condominiumId: null })),
    )

    expect(result.condominiumId).toBeNull()
    expect(accessService.resolveAccess).not.toHaveBeenCalled()
  })
})
