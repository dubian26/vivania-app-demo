/**
 * Predefined color themes (D-038). The colors live in app/globals.css
 * (`:root[data-theme="<id>"]`); this list feeds the picker in
 * Administración > Apariencia. Keep it in sync with the backend
 * (domain/setting/theme.ts) and the demo emulator.
 */
export const THEME_IDS = ["vivania", "naranja"] as const

export type ThemeId = (typeof THEME_IDS)[number]

export const DEFAULT_THEME: ThemeId = "vivania"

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
    description: "Verde con fondos claros. Es el tema de siempre.",
    light: {
      primary: "oklch(0.527 0.154 150.069)",
      background: "oklch(0.975 0.014 150)",
      card: "oklch(1 0 0)",
    },
    dark: {
      primary: "oklch(0.448 0.119 151.328)",
      background: "oklch(0.17 0.015 162)",
      card: "oklch(0.225 0.02 160)",
    },
    barColor: { light: "#15803d", dark: "#0d1a13" },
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
      background: "oklch(0.17 0.004 286)",
      card: "oklch(0.235 0.006 286)",
    },
    barColor: { light: "#e8590c", dark: "#18181b" },
  },
]

export const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === "string" && (THEME_IDS as readonly string[]).includes(value)

export const findTheme = (id: ThemeId): ThemeOption =>
  THEMES.find((theme) => theme.id === id) ?? THEMES[0]
