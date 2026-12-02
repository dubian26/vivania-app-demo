import { cn } from "@/lib/utils"
import { LoaderCircle } from "lucide-react"

interface Props {
  label?: string
  className?: string
}

// Spinning icon with an optional visible label ("Cargando…").
export function LoadingSpinner({ label, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2",
        "text-sm text-muted-foreground",
        className
      )}
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-4 shrink-0 text-primary motion-safe:animate-spin"
      />
      {label}
    </span>
  )
}
