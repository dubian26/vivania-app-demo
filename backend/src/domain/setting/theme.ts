/**
 * Color themes the platform administrator can pick (D-038). The colors
 * live in the frontend (`globals.css`); the backend only keeps the id.
 */
export const THEMES = ['vivania', 'naranja'] as const

export type Theme = (typeof THEMES)[number]

export const DEFAULT_THEME: Theme = 'vivania'

export const isTheme = (value: unknown): value is Theme =>
  typeof value === 'string' && (THEMES as readonly string[]).includes(value)
