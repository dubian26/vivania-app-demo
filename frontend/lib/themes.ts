/**
 * Predefined color themes (D-038). The colors live in app/globals.css
 * (`:root[data-theme="<id>"]`); this list feeds the «Apariencia» dialog of
 * the user menu. Keep it in sync with the backend (domain/setting/theme.ts).
 */
export const THEME_IDS = ["vivania", "naranja"] as const

export type ThemeId = (typeof THEME_IDS)[number]

export const DEFAULT_THEME: ThemeId = "vivania"

/** Each person's choice, kept per device so the server paints it. */
export const THEME_COOKIE = "vivania-theme"
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export interface ThemeOption {
  id: ThemeId
  name: string
  description: string
  /** Sample colors for the preview: primary, background, card. */
  light: ThemeSwatch
  dark: ThemeSwatch
  /** Browser bar color (meta theme-color) in light and dark mode. */
  barColor: { light: string; dark: string }
}

export interface ThemeSwatch {
  primary: string
  background: string
  card: string
}

export const THEMES: ThemeOption[] = [
  {
    id: "vivania",
    name: "Vivania",
    description: "Verde con fondos claros. Es el tema predeterminado.",
    light: {
      primary: "oklch(0.527 0.154 150.069)",
      background: "oklch(0.975 0.014 150)",
      card: "oklch(1 0 0)",
    },
    dark: {
      primary: "oklch(0.56 0.14 151)",
      background: "oklch(0.285 0.012 250)",
      card: "oklch(0.35 0.013 250)",
    },
    barColor: { light: "#15803d", dark: "#2f343b" },
  },
  {
    id: "naranja",
    name: "Naranja",
    description: "Naranja con fondos en gris claro.",
    light: {
      primary: "oklch(0.63 0.2 41)",
      background: "oklch(0.948 0.002 286)",
      card: "oklch(1 0 0)",
    },
    dark: {
      primary: "oklch(0.66 0.19 44)",
      background: "oklch(0.285 0.012 250)",
      card: "oklch(0.35 0.013 250)",
    },
    barColor: { light: "#e8590c", dark: "#2f343b" },
  },
]

export const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === "string" && (THEME_IDS as readonly string[]).includes(value)

export const findTheme = (id: ThemeId): ThemeOption =>
  THEMES.find((theme) => theme.id === id) ?? THEMES[0]
