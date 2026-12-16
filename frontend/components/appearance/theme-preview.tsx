import type { ThemeSwatch } from "@/lib/themes"
import { cn } from "@/lib/utils"

interface Props {
  swatch: ThemeSwatch
  dark?: boolean
}

// Miniature of the app (sidebar, title, card and button) in a theme.
export function ThemePreview({ swatch, dark = false }: Props) {
  const line = dark ? "oklch(1 0 0 / 18%)" : "oklch(0 0 0 / 10%)"
  return (
    <div
      aria-hidden="true"
      className="flex h-24 flex-1 gap-1.5 p-2"
      style={{ background: swatch.background }}
    >
      <div className="flex w-1/4 flex-col gap-1.5 pt-1">
        <span
          className="h-2 w-3/4 rounded-full"
          style={{ background: swatch.primary }}
        />
        <Bar width="w-full" color={line} />
        <Bar width="w-2/3" color={line} />
      </div>
      <div
        className={cn(
          "flex flex-1 flex-col justify-between rounded-md p-2",
          "shadow-xs"
        )}
        style={{ background: swatch.card }}
      >
        <div className="flex flex-col gap-1">
          <span
            className="h-2 w-1/2 rounded-full"
            style={{ background: swatch.primary }}
          />
          <Bar width="w-5/6" color={line} />
        </div>
        <span
          className="h-3.5 w-12 self-end rounded"
          style={{ background: swatch.primary }}
        />
      </div>
    </div>
  )
}

function Bar({ width, color }: { width: string; color: string }) {
  return (
    <span
      className={cn("h-1.5 rounded-full", width)}
      style={{ background: color }}
    />
  )
}
