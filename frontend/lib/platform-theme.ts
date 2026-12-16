import { DEFAULT_THEME, isThemeId, THEME_COOKIE } from "@/lib/themes"
import type { ThemeId } from "@/lib/themes"
import { createSettingRepo } from "@/repositories/setting-repository"
import { cookies } from "next/headers"
import { cache } from "react"

/**
 * Color theme for this request (D-038): the one the person picked on this
 * device or, without a choice, the platform default. Read once per request
 * (the root layout and its viewport share it). If the API cannot answer,
 * the page still renders with the built-in default.
 */
export const loadTheme = cache(async (): Promise<ThemeId> => {
  const cookieStore = await cookies()
  const chosen = cookieStore.get(THEME_COOKIE)?.value
  if (isThemeId(chosen)) return chosen

  try {
    return await createSettingRepo().getTheme()
  } catch {
    return DEFAULT_THEME
  }
})
