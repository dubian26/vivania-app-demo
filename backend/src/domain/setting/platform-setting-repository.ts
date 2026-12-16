import type { Theme } from './theme'

/** Settings that apply to the whole platform (one row). */
export abstract class PlatformSettingRepository {
  abstract getTheme(): Promise<Theme>
  abstract saveTheme(theme: Theme): Promise<void>
}
