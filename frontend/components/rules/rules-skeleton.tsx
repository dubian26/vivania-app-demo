import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const CARD = "flex flex-col gap-5 rounded-xl border bg-card p-4 md:p-6"

// Label and input, as each numeric field of RulesForm.
function FieldSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-44 rounded-md" />
      <Skeleton className="h-9 w-full rounded-3xl" />
    </div>
  )
}

// Checkbox with label and hint, as the participation options.
function CheckSkeleton() {
  return (
    <div className="flex items-start gap-3">
      <Skeleton className="size-4 shrink-0 rounded-sm" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-4 w-48 rounded-md" />
        <Skeleton className="h-4 w-4/5 rounded-md" />
      </div>
    </div>
  )
}

// First load of /reglamento: intro, the three cards and the save bar.
export function RulesSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-3xl flex-col gap-3"
    >
      <span className="sr-only">Cargando reglamento…</span>
      <div aria-hidden="true" className="flex flex-col gap-1.5">
        <Skeleton className="h-4 w-full max-w-xl rounded-md" />
        <Skeleton className="h-4 w-3/5 rounded-md" />
      </div>

      <div aria-hidden="true" className={CARD}>
        <Skeleton className="h-5 w-40 rounded-md" />
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32 rounded-md" />
          <div className="grid gap-2 sm:grid-cols-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        </div>
      </div>

      <div aria-hidden="true" className={CARD}>
        <Skeleton className="h-5 w-32 rounded-md" />
        <div className="grid gap-5 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
      </div>

      <div aria-hidden="true" className={CARD}>
        <Skeleton className="h-5 w-32 rounded-md" />
        <CheckSkeleton />
        <CheckSkeleton />
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "flex flex-col-reverse items-stretch gap-3",
          "sm:flex-row sm:items-center sm:justify-between"
        )}
      >
        <Skeleton className="h-3 w-64 rounded-md" />
        <Skeleton className="h-9 w-full rounded-full sm:w-44" />
      </div>
    </div>
  )
}
