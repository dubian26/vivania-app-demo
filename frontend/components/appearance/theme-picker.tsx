"use client"

import { ThemePreview } from "@/components/appearance/theme-preview"
import { THEME_COOKIE, THEME_COOKIE_MAX_AGE, THEMES } from "@/lib/themes"
import type { ThemeId, ThemeOption } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { CheckIcon } from "lucide-react"
import { useState } from "react"

// Paints the theme right away and keeps it on this device (D-038).
const applyTheme = (id: ThemeId) => {
  document.documentElement.setAttribute("data-theme", id)
  document.cookie =
    `${THEME_COOKIE}=${id}; path=/; ` +
    `max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`
}

const readTheme = (): ThemeId => {
  const value = document.documentElement.getAttribute("data-theme")
  return THEMES.find((theme) => theme.id === value)?.id ?? THEMES[0].id
}

// Cards to pick a color theme, each with a light and a dark preview.
export function ThemePicker() {
  const [current, setCurrent] = useState<ThemeId>(readTheme)

  const choose = (option: ThemeOption) => {
    applyTheme(option.id)
    setCurrent(option.id)
  }

  return (
    <div
      role="radiogroup"
      aria-label="Tema de color"
      className="grid gap-3 sm:grid-cols-2"
    >
      {THEMES.map((option) => {
        const selected = option.id === current
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(option)}
            className={cn(
              "flex flex-col overflow-hidden rounded-xl border-2 bg-card",
              "text-left transition-colors outline-none",
              "focus-visible:ring-3 focus-visible:ring-ring/50",
              selected
                ? "border-primary"
                : "border-border hover:border-primary/50"
            )}
          >
            <div className="flex border-b">
              <ThemePreview swatch={option.light} />
              <ThemePreview swatch={option.dark} dark />
            </div>
            <div className="flex items-start gap-3 p-3">
              <span
                className="mt-0.5 size-5 shrink-0 rounded-full"
                style={{ background: option.light.primary }}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold">{option.name}</span>
                <span className="text-sm text-muted-foreground">
                  {option.description}
                </span>
              </div>
              {selected && (
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-1 rounded-full",
                    "bg-primary px-2 py-0.5 text-xs font-medium",
                    "text-primary-foreground"
                  )}
                >
                  <CheckIcon className="size-3.5" />
                  En uso
                </span>
              )}
            </div>
          </button>
        )
      })}
    </div>
  )
}
