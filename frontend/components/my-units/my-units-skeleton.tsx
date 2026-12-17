import { Title } from "@/components/common/title"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const CARD = "flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 sm:p-4"

// Label over value, as the <dl> pairs of the unit and rules cards.
function PairSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-1.5", wide && "col-span-2")}>
      <Skeleton className="h-3 w-20 rounded-md" />
      <Skeleton className="h-4 w-24 rounded-md" />
    </div>
  )
}

function UnitCardSkeleton() {
  return (
    <div className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 rounded-md" />
          <Skeleton className="h-5 w-36 rounded-md" />
        </div>
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <PairSkeleton />
        <PairSkeleton />
        <PairSkeleton wide />
      </div>
    </div>
  )
}

// First load of /mis-unidades: real title, then coefficient, units and the
// condominium card in the same grid as MyUnitsView.
export function MyUnitsSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-4xl flex-col gap-3"
    >
      <span className="sr-only">Cargando tus unidades…</span>
      <div className="flex flex-col gap-1.5">
        <Title>Mis unidades</Title>
        <Skeleton aria-hidden="true" className="h-4 w-72 rounded-md" />
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-1 items-start gap-3 md:grid-cols-2"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div className={cn(CARD, "gap-2")}>
            <Skeleton className="h-4 w-52 rounded-md" />
            <Skeleton className="h-7 w-28 rounded-md" />
            <Skeleton className="h-3 w-4/5 rounded-md" />
          </div>
          <UnitCardSkeleton />
          <UnitCardSkeleton />
        </div>
        <div className={CARD}>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-56 rounded-md" />
            <Skeleton className="h-3 w-28 rounded-md" />
            <Skeleton className="h-4 w-44 rounded-md" />
          </div>
          <div className="flex flex-col gap-2 border-t pt-3">
            <Skeleton className="h-4 w-40 rounded-md" />
            <div className="grid grid-cols-2 gap-2">
              <PairSkeleton />
              <PairSkeleton />
              <PairSkeleton />
              <PairSkeleton />
              <PairSkeleton wide />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
