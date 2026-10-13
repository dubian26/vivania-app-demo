import { AuthController } from '@/infrastructure/api/user/auth.controller'
import { setAuthCookies } from '@/shared/util/cookie-helper'
import type { FastifyReply, FastifyRequest } from 'fastify'

jest.mock('@/shared/util/cookie-helper', () => ({
  setAuthCookies: jest.fn(),
  setAccessTokenCookie: jest.fn(),
  clearAuthCookies: jest.fn(),
}))

describe('AuthController profile', () => {
  it('renews session cookies with the saved profile data', async () => {
    const userInfo = {
      id: 'user-id', email: 'user@example.com', firstName: 'Daniel',
      lastName: 'Sepulveda', roleId: 'role-id', roleName: 'Cliente',
    }
    const result = { id: userInfo.id, message: 'Perfil actualizado.', userInfo }
    const send = jest.fn().mockResolvedValue(result)
    const controller = new AuthController({ send })
    const reply = {} as FastifyReply
    const request = { user: { ...userInfo, firstName: 'Dubian' } } as unknown as FastifyRequest & { user: typeof userInfo }

    await expect(controller.updateProfile({ firstName: 'Daniel' }, request, reply)).resolves.toEqual(result)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      userId: userInfo.id, input: { firstName: 'Daniel' },
    }))
    expect(setAuthCookies).toHaveBeenCalledWith(reply, userInfo)
  })
})
