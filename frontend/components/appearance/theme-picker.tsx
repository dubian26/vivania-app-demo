"use client"

import { ThemePreview } from "@/components/appearance/theme-preview"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { useAuth } from "@/hooks/use-auth"
import { THEMES, type ThemeId, type ThemeOption } from "@/lib/themes"
import { cn } from "@/lib/utils"
import { createSettingRepo } from "@/repositories/setting-repository"
import { CheckIcon, Loader2 } from "lucide-react"
import { useState } from "react"

interface Props {
  theme: ThemeId
}

// Paints the theme right away; the refresh brings the server render in line.
const paintTheme = (id: ThemeId) => {
  document.documentElement.setAttribute("data-theme", id)
}

// Administración > Apariencia (D-038): the platform administrator picks
// one of the predefined color themes for every user.
export function ThemePicker({ theme }: Props) {
  const { refresh } = useRouteTransition()
  const { authorizedTo } = useAuth()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [current, setCurrent] = useState(theme)
  const [saving, setSaving] = useState<ThemeId | null>(null)
  const canEdit = authorizedTo("/apariencia/editar")

  const choose = async (option: ThemeOption) => {
    if (!canEdit || loading || option.id === current) return
    setSaving(option.id)
    const result = await run(createSettingRepo().updateTheme(option.id))
    setSaving(null)
    if (!result) return

    paintTheme(option.id)
    setCurrent(option.id)
    showMessage(`Tema «${option.name}» aplicado.`)
    refresh()
  }

  return (
    <div className="flex w-full max-w-3xl flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        El color se aplica a toda la plataforma. Cada persona sigue eligiendo
        modo claro u oscuro en su menú.
      </p>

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
              disabled={!canEdit || loading}
              onClick={() => choose(option)}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border-2 bg-card",
                "text-left transition-colors outline-none",
                "focus-visible:ring-3 focus-visible:ring-ring/50",
                "disabled:cursor-default",
                selected
                  ? "border-primary"
                  : "border-border enabled:hover:border-primary/50"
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
                {saving === option.id && (
                  <Loader2 className="size-5 shrink-0 animate-spin" />
                )}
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

      {!canEdit && (
        <p className="text-sm text-muted-foreground">
          Solo puedes ver los temas: no tienes permiso para cambiarlos.
        </p>
      )}
    </div>
  )
}
