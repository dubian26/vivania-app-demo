"use client"

import { Button } from "@/components/ui/button"
import { usePullToLoad } from "@/hooks/use-pull-to-load"
import { cn } from "@/lib/utils"
import { Progress } from "@base-ui/react/progress"
import { ArrowDown, Check, LoaderCircle } from "lucide-react"
import { useCallback } from "react"

const MAX_PULL_OFFSET = 20
const numberFormatter = new Intl.NumberFormat("es-CO")

const HINT_WHEEL = "Sigue desplazándote al final para cargar más"
const HINT_TOUCH = "Al final, desliza hacia arriba para cargar más"
const HINT_PULLING = "Continúa para cargar más"
const HINT_RELEASE = "Suelta para cargar más"
const HINT_LOADING = "Cargando más registros…"

// Text of the pull indicator. Fine pointers (mouse) and touch screens get
// a different idle hint.
function pullHint(
  loading: boolean,
  progress: number,
  readyToRelease: boolean,
  touchDevice: boolean
) {
  if (loading) return HINT_LOADING
  if (readyToRelease) return HINT_RELEASE
  if (progress > 0) return HINT_PULLING
  return touchDevice ? HINT_TOUCH : HINT_WHEEL
}

interface Props {
  loading: boolean
  hasMore: boolean
  loadedRows: number
  totalRows: number
  onLoadMore: () => void
}

export function ScrollPagination({
  loading,
  hasMore,
  loadedRows,
  totalRows,
  onLoadMore,
}: Props) {
  const canLoad = hasMore && !loading
  const { progress, readyToRelease, resetPull } = usePullToLoad({
    enabled: canLoad,
    onLoad: onLoadMore,
  })

  const handleLoadMore = useCallback(() => {
    if (!canLoad) return

    resetPull()
    onLoadMore()
  }, [canLoad, onLoadMore, resetPull])

  const pullProgress = progress
  const wheelHint = pullHint(loading, pullProgress, readyToRelease, false)
  const touchHint = pullHint(loading, pullProgress, readyToRelease, true)
  const loadedLabel = numberFormatter.format(loadedRows)
  const totalLabel = numberFormatter.format(totalRows)
  const progressText = `${loadedLabel} de ${totalLabel} registros cargados`
  const status = loading
    ? "Cargando más registros…"
    : totalRows === 0
      ? "Sin resultados"
      : hasMore
        ? `${loadedLabel} de ${totalLabel} registros cargados`
        : "Todos los registros cargados"

  return (
    <section
      className="@container w-full pt-2 pb-4"
      aria-label="Paginación de registros"
    >
      <p className="sr-only" role="status" aria-atomic="true">
        {status}
      </p>
      <div
        className={cn(
          "flex min-h-16 w-full flex-col gap-3 rounded-xl border px-4 py-2.5",
          "bg-card/75 shadow-sm shadow-foreground/5 backdrop-blur-md",
          "supports-backdrop-filter:bg-card/40",
          "transition-[transform,border-color] duration-200 ease-out",
          "motion-reduce:transform-none! motion-reduce:transition-none",
          "@min-[640px]:flex-row @min-[640px]:items-center",
          "@min-[640px]:justify-between @min-[640px]:gap-4",
          pullProgress > 0 ? "border-primary/45" : "border-primary/20"
        )}
        style={{
          transform: `translateY(-${pullProgress * MAX_PULL_OFFSET}px)`,
        }}
        aria-busy={loading}
      >
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {totalRows === 0 ? (
              "0 registros encontrados"
            ) : (
              <>
                Mostrando{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {loadedLabel}
                </span>{" "}
                de{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {totalLabel}
                </span>{" "}
                {totalRows === 1 ? "registro" : "registros"}
              </>
            )}
          </p>
          {totalRows > 0 ? (
            <Progress.Root
              value={Math.min(loadedRows, totalRows)}
              max={totalRows}
              aria-label="Registros cargados"
              aria-valuetext={progressText}
              className="w-full @min-[640px]:w-56"
            >
              <Progress.Track
                className={cn(
                  "h-1 overflow-hidden rounded-full",
                  "bg-primary/10"
                )}
              >
                <Progress.Indicator
                  className={cn(
                    "h-full rounded-full bg-primary",
                    "transition-[width] duration-300",
                    "motion-reduce:transition-none"
                  )}
                />
              </Progress.Track>
            </Progress.Root>
          ) : null}
        </div>

        {hasMore || loading ? (
          <div
            className={cn(
              "flex flex-col items-center gap-1.5",
              "@min-[640px]:items-end"
            )}
          >
            <Button
              variant="outline"
              disabled={loading}
              onClick={handleLoadMore}
              className="w-full @min-[640px]:w-auto @min-[640px]:min-w-48"
            >
              {loading ? (
                <>
                  <LoaderCircle
                    data-icon="inline-start"
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                  Cargando…
                </>
              ) : (
                <>
                  Cargar más registros
                  <ArrowDown data-icon="inline-end" aria-hidden="true" />
                </>
              )}
            </Button>
            <div
              className={cn(
                "flex items-center gap-2",
                "text-xs text-muted-foreground"
              )}
            >
              <PullIndicator progress={pullProgress} />
              <span className="pointer-fine:hidden">{touchHint}</span>
              <span className="hidden pointer-fine:inline">{wheelHint}</span>
            </div>
          </div>
        ) : totalRows > 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Check aria-hidden="true" className="size-4 text-primary" />
            Todos los registros cargados
          </p>
        ) : null}
      </div>
    </section>
  )
}

function PullIndicator({ progress }: { progress: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0">
      <circle
        cx="10"
        cy="10"
        r="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="text-primary/15"
      />
      <circle
        cx="10"
        cy="10"
        r="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - progress}
        transform="rotate(-90 10 10)"
        className={cn(
          "text-primary",
          "transition-[stroke-dashoffset] duration-150",
          "motion-reduce:transition-none"
        )}
      />
    </svg>
  )
}
