import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const LIST_SIZE = 4

// Same layout as AssemblyCard: title with badges, date/time/place and the
// two action buttons.
export function AssemblyCardSkeleton() {
  return (
    <li
      aria-hidden="true"
      className={cn(
        "flex items-start justify-between gap-3",
        "rounded-lg border border-border/70 bg-content p-3"
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-4 w-40 rounded-md" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-3 w-16 rounded-md" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
          <Skeleton className="h-4 w-48 rounded-md" />
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
        </div>
      </div>
      <div className="flex gap-1">
        <Skeleton className="size-7 rounded-md" />
        <Skeleton className="size-7 rounded-md" />
      </div>
    </li>
  )
}

interface ListProps {
  count?: number
}

// Placeholder of the whole list while the page reloads (filter, save).
export function AssembliesListSkeleton({ count = LIST_SIZE }: ListProps) {
  const items = Array.from({ length: count }, (_, index) => index)
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col">
      <span className="sr-only">Cargando asambleas…</span>
      <ul
        className={cn(
          "flex flex-col gap-2 rounded-xl border border-border bg-card p-2"
        )}
      >
        {items.map((item) => (
          <AssemblyCardSkeleton key={item} />
        ))}
      </ul>
    </div>
  )
}

// First load from the menu: toolbar (filter and button) plus the list.
export function AssembliesPageSkeleton() {
  return (
    <div className="flex w-full flex-col gap-3">
      <div
        aria-hidden="true"
        className={cn(
          "flex flex-col gap-3",
          "sm:flex-row sm:items-center sm:justify-between"
        )}
      >
        <Skeleton className="h-9 w-full rounded-full sm:w-48" />
        <Skeleton className="h-9 w-full rounded-full sm:w-40" />
      </div>
      <AssembliesListSkeleton />
    </div>
  )
}

const AGENDA_SIZE = 4

// Detail page: back link, title with badges, schedule, then the agenda.
export function AssemblyDetailSkeleton() {
  const items = Array.from({ length: AGENDA_SIZE }, (_, index) => index)
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-4xl flex-col gap-3"
    >
      <span className="sr-only">Cargando asamblea…</span>
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24 rounded-md" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-1 flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-6 w-56 rounded-md" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
              <Skeleton className="h-4 w-48 rounded-md" />
              <Skeleton className="h-4 w-20 rounded-md" />
              <Skeleton className="h-4 w-36 rounded-md" />
            </div>
          </div>
          <div className="flex gap-1">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-3 w-36 rounded-md" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-40 rounded-full" />
            <Skeleton className="h-8 w-32 rounded-full" />
          </div>
        </div>
        <ol className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item}
              className={cn(
                "flex items-start gap-3 rounded-lg border border-border/70",
                "bg-content p-3"
              )}
            >
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-3/5 rounded-md" />
                <Skeleton className="h-4 w-2/5 rounded-md" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
