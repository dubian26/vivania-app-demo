import { DEFAULT_THEME, isThemeId } from "@/lib/themes"
import { db } from "../store"

// GET /settings/theme — public, like the backend: default theme for
// devices where the person has not picked one (D-038).
export function getTheme(): { theme: string } {
  const theme = db().theme
  return { theme: isThemeId(theme) ? theme : DEFAULT_THEME }
}
