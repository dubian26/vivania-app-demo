import { GetThemeHandler } from '@/application/setting/get-theme.handler'
import { UpdateThemeCommand } from '@/application/setting/update-theme.command'
import { UpdateThemeHandler } from '@/application/setting/update-theme.handler'
import type { PlatformSettingRepository } from '@/domain/setting/platform-setting-repository'
import { createTestContext, permission } from '../test-context'

describe('Theme handlers', () => {
  function setup() {
    const ctx = createTestContext()
    const repository = {
      getTheme: jest.fn().mockResolvedValue('vivania'),
      saveTheme: jest.fn().mockResolvedValue(undefined),
    }
    const settings = repository as unknown as PlatformSettingRepository
    const update = new UpdateThemeHandler(
      ctx.validator,
      ctx.authService,
      settings,
    )
    const get = new GetThemeHandler(settings)
    const allowed = { permissions: [permission('/apariencia/editar')] }
    return { ...ctx, update, get, repository, allowed }
  }

  it('returns the platform theme', async () => {
    const { get } = setup()

    await expect(get.handle()).resolves.toEqual({ theme: 'vivania' })
  })

  it('saves a predefined theme without a condominium selected', async () => {
    const { update, run, repository, allowed } = setup()

    const result = await run(allowed, () =>
      update.handle(new UpdateThemeCommand({ theme: 'naranja' })),
    )

    expect(repository.saveTheme).toHaveBeenCalledWith('naranja')
    expect(result.id).toBe('naranja')
  })

  it('rejects an unknown theme', async () => {
    const { update, run, repository, allowed } = setup()

    await expect(
      run(allowed, () =>
        update.handle(new UpdateThemeCommand({ theme: 'morado' })),
      ),
    ).rejects.toThrow()
    expect(repository.saveTheme).not.toHaveBeenCalled()
  })

  it('requires the edit permission', async () => {
    const { update, run, repository } = setup()

    await expect(
      run({}, () =>
        update.handle(new UpdateThemeCommand({ theme: 'naranja' })),
      ),
    ).rejects.toThrow()
    expect(repository.saveTheme).not.toHaveBeenCalled()
  })
})
