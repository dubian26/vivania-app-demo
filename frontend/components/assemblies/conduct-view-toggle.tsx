"use client"

import { useConductView } from "@/contexts/conduct-view"
import type { ConductView } from "@/lib/conduct-view"
import { cn } from "@/lib/utils"
import { LayoutGrid, Text, type LucideIcon } from "lucide-react"

const OPTIONS: { view: ConductView; label: string; icon: LucideIcon }[] = [
  { view: "simple", label: "Simple", icon: LayoutGrid },
  { view: "detailed", label: "Detallada", icon: Text },
]

// D-037: switches «Conducir» between icons and full explanations.
export function ConductViewToggle() {
  const { view, setView } = useConductView()
  return (
    <div
      role="group"
      aria-label="Vista de la pantalla"
      className="flex rounded-full border border-border p-0.5"
    >
      {OPTIONS.map((option) => {
        const Icon = option.icon
        const active = option.view === view
        return (
          <button
            key={option.view}
            type="button"
            aria-pressed={active}
            onClick={() => setView(option.view)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm",
              "outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
