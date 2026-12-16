import { GetThemeHandler } from '@/application/setting/get-theme.handler'

describe('GetThemeHandler', () => {
  it('returns the default theme of the platform', async () => {
    const repository = { getTheme: jest.fn().mockResolvedValue('vivania') }
    const handler = new GetThemeHandler(
      repository,
    )

    await expect(handler.handle()).resolves.toEqual({ theme: 'vivania' })
  })
})
