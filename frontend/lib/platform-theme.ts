import { DEFAULT_THEME, type ThemeId } from "@/lib/themes"
import { createSettingRepo } from "@/repositories/setting-repository"
import { cache } from "react"

/**
 * Theme chosen by the platform administrator, read once per request (the
 * root layout and its viewport share it). If the API cannot answer, the
 * page still renders with the default theme.
 */
export const loadPlatformTheme = cache(async (): Promise<ThemeId> => {
  try {
    return await createSettingRepo().getTheme()
  } catch {
    return DEFAULT_THEME
  }
})
