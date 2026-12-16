"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { ThemePicker } from "@/components/appearance/theme-picker"
import { cn } from "@/lib/utils"
import { MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// User menu > Apariencia: color theme and light/dark mode, per device.
export function AppearanceDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Apariencia</DialogTitle>
            <DialogDescription>
              Elige el color de la aplicación. Se guarda en este dispositivo.
            </DialogDescription>
          </DialogHeader>
          <ThemePicker />
          <ModeSwitch />
        </DialogContent>
      )}
    </Dialog>
  )
}

function ModeSwitch() {
  const { resolvedTheme, setTheme } = useTheme()
  const modes = [
    { id: "light", label: "Claro", Icon: SunIcon },
    { id: "dark", label: "Oscuro", Icon: MoonIcon },
  ]

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Modo</span>
      <div role="radiogroup" aria-label="Modo" className="flex gap-2">
        {modes.map(({ id, label, Icon }) => {
          const selected = resolvedTheme === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(id)}
              className={cn(
                "flex h-11 flex-1 items-center justify-center gap-2",
                "rounded-lg border-2 text-sm font-medium",
                "transition-colors outline-none",
                "focus-visible:ring-3 focus-visible:ring-ring/50",
                selected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary/50"
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
