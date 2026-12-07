"use client"

import { useRouteTransition } from "@/contexts/route-transition"
import { cn } from "@/lib/utils"
import { type ReactNode } from "react"
import { LoadingSpinner } from "./loading-spinner"

interface Props {
  children: ReactNode
  className?: string
  /**
   * Shown in place of the content while the page reloads (e.g. a
   * skeleton). Without it the content is dimmed under a spinner.
   */
  pendingFallback?: ReactNode
}

/**
 * Wraps the data of a page (summary, table). While the page reloads after
 * a filter change or a save it dims the content and shows a spinner, or
 * shows `pendingFallback` instead.
 */
export function PendingRegion({ children, className, pendingFallback }: Props) {
  const { isPending } = useRouteTransition()

  if (pendingFallback !== undefined) {
    return (
      <div
        aria-busy={isPending}
        className={cn("flex w-full flex-col gap-3", className)}
      >
        {isPending ? pendingFallback : children}
      </div>
    )
  }

  return (
    <div
      aria-busy={isPending}
      className={cn("relative flex w-full flex-col gap-3", className)}
    >
      <div
        className={cn(
          "flex w-full flex-col gap-3 transition-opacity duration-200",
          "motion-reduce:transition-none",
          isPending && "pointer-events-none opacity-50"
        )}
      >
        {children}
      </div>
      {isPending && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "absolute inset-x-0 top-0 z-10 flex justify-center",
            "pt-16"
          )}
        >
          <LoadingSpinner
            label="Cargando…"
            className={cn(
              "rounded-full border border-primary/20 bg-card px-4 py-2",
              "font-medium text-foreground shadow-md"
            )}
          />
        </div>
      )}
    </div>
  )
}
