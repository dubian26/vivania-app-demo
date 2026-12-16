import { RequestHandler } from '@/base/mediator'
import { Injectable } from '@/base/util/injectable'
import { PlatformSettingRepository } from '@/domain/setting/platform-setting-repository'
import type { Theme } from '@/domain/setting/theme'
import type { GetThemeQuery } from './get-theme.query'

export interface ThemeModel {
  theme: Theme
}

/**
 * Color theme of the platform. Public: the login page is painted with it
 * too.
 */
@Injectable()
export class GetThemeHandler
  implements RequestHandler<GetThemeQuery, ThemeModel> {
  constructor(private readonly settingRepository: PlatformSettingRepository) { }

  async handle(): Promise<ThemeModel> {
    const theme = await this.settingRepository.getTheme()
    return { theme }
  }
}
