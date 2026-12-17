import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { MyAssembliesHeader } from "./my-assemblies-list"

const LIST_SIZE = 3

// Same layout as an item of MyAssembliesList: title and schedule on the
// left, status badge and chevron on the right.
function MyAssemblyItemSkeleton() {
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-3",
        "rounded-lg border border-border/70 bg-content p-3"
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-5 w-44 rounded-md" />
        <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-4">
          <Skeleton className="h-4 w-48 rounded-md" />
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="size-4 rounded-md" />
      </div>
    </li>
  )
}

// First load of /mis-asambleas: the real header plus placeholder items.
export function MyAssembliesPageSkeleton() {
  const items = Array.from({ length: LIST_SIZE }, (_, index) => index)
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-3xl flex-col gap-4"
    >
      <span className="sr-only">Cargando tus asambleas…</span>
      <MyAssembliesHeader />
      <ul aria-hidden="true" className="flex flex-col gap-2">
        {items.map((item) => (
          <MyAssemblyItemSkeleton key={item} />
        ))}
      </ul>
    </div>
  )
}

// A section card of the detail: heading with icon, then some rows.
function SectionSkeleton({
  titleWidth,
  rows,
}: {
  titleWidth: string
  rows: number
}) {
  const items = Array.from({ length: rows }, (_, index) => index)
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border",
        "bg-card p-3 sm:p-4"
      )}
    >
      <div className="flex items-center gap-2">
        <Skeleton className="size-4 rounded-md" />
        <Skeleton className={cn("h-5 rounded-md", titleWidth)} />
      </div>
      <div className="flex flex-col gap-2.5">
        {items.map((item) => (
          <div key={item} className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-3/5 rounded-md" />
            <Skeleton className="h-4 w-12 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  )
}

// Detail /mis-asambleas/[id]: back link, title, condominium and schedule,
// then the QR card and the units and agenda cards.
export function MyAssemblyViewSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-4xl flex-col gap-4"
    >
      <span className="sr-only">Cargando asamblea…</span>
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28 rounded-md" />
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-6 w-56 rounded-md" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-4 w-40 rounded-md" />
        <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-4">
          <Skeleton className="h-4 w-48 rounded-md" />
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div
          className={cn(
            "flex flex-col gap-3 rounded-xl border border-border",
            "bg-card p-3 sm:p-4"
          )}
        >
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 rounded-md" />
            <Skeleton className="h-5 w-32 rounded-md" />
          </div>
          <div className="flex flex-col items-center gap-3">
            <Skeleton className="aspect-square w-full max-w-64 rounded-xl" />
            <Skeleton className="h-4 w-4/5 max-w-sm rounded-md" />
            <Skeleton className="h-4 w-3/5 max-w-xs rounded-md" />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SectionSkeleton titleWidth="w-28" rows={2} />
          <SectionSkeleton titleWidth="w-32" rows={4} />
        </div>
      </div>
    </div>
  )
}
