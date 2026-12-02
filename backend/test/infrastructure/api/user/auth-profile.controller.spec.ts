import type { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import type { SessionUserService } from '@/application/user/session-user.service'
import { AuthController } from '@/infrastructure/api/user/auth.controller'
import { setAuthCookies } from '@/shared/util/cookie-helper'
import type { FastifyReply, FastifyRequest } from 'fastify'

jest.mock('@/shared/util/cookie-helper', () => ({
  setAuthCookies: jest.fn(),
  setAccessTokenCookie: jest.fn(),
  clearAuthCookies: jest.fn(),
}))

describe('AuthController profile', () => {
  const userInfo = {
    id: 'user-id',
    email: 'user@example.com',
    firstName: 'Daniel',
    lastName: 'Sepulveda',
    roleId: 'role-id',
    roleName: 'Cliente',
  }

  function setup(requestUser: Record<string, unknown>) {
    const result = { id: userInfo.id, message: 'Perfil actualizado.', userInfo }
    const send = jest.fn().mockResolvedValue(result)
    const controller = new AuthController(
      { send },
      {} as CondominiumAccessService,
      {} as SessionUserService,
    )
    const reply = {} as FastifyReply
    const request = { user: requestUser } as unknown as FastifyRequest & {
      user: typeof userInfo
    }
    return { controller, send, reply, request, result }
  }

  beforeEach(() => jest.clearAllMocks())

  it('renews session cookies with the saved profile data', async () => {
    const { controller, send, reply, request, result } = setup({
      ...userInfo,
      firstName: 'Dubian',
    })
    const expectedUser = {
      ...userInfo,
      condominiumId: null,
      condominiumName: null,
    }

    await expect(
      controller.updateProfile({ firstName: 'Daniel' }, request, reply),
    ).resolves.toEqual({ ...result, userInfo: expectedUser })
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: userInfo.id,
        input: { firstName: 'Daniel' },
      }),
    )
    expect(setAuthCookies).toHaveBeenCalledWith(reply, expectedUser)
  })

  it('keeps the active condominium on re-issue', async () => {
    const { controller, reply, request } = setup({
      ...userInfo,
      condominiumId: 'condo-id',
      condominiumName: 'Los Almendros',
    })

    await controller.updateProfile({ firstName: 'Daniel' }, request, reply)

    expect(setAuthCookies).toHaveBeenCalledWith(
      reply,
      expect.objectContaining({
        firstName: 'Daniel',
        condominiumId: 'condo-id',
        condominiumName: 'Los Almendros',
      }),
    )
  })
})
