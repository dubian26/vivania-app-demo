import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { QuorumModel } from "@/models/desk-model"
import { Users } from "lucide-react"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

/**
 * F3-04 (D-031): coefficient present against the roll, with the
 * threshold of the rules marked on the bar.
 */
export function QuorumPanel({ quorum }: { quorum: QuorumModel }) {
  const fill = Math.min(100, Math.max(0, quorum.presentPercent))
  const mark = Math.min(100, Math.max(0, quorum.requiredPercent))
  const details = [
    count(quorum.attendees, "persona", "personas"),
    count(quorum.units, "unidad", "unidades"),
  ]
  if (quorum.left > 0) {
    details.push(count(quorum.left, "se retiró", "se retiraron"))
  }
  if (quorum.absent > 0) {
    details.push(count(quorum.absent, "ausente", "ausentes"))
  }
  return (
    <section
      aria-labelledby="quorum-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="quorum-heading"
          className={cn(
            "flex items-center gap-2 text-base font-semibold",
            "[&_svg]:size-4 [&_svg]:text-primary"
          )}
        >
          <Users aria-hidden="true" />
          Quórum
        </h2>
        <Badge
          variant="outline"
          className={cn(
            quorum.reached
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-amber-500/40 bg-amber-500/10 text-amber-800 " +
                  "dark:text-amber-300"
          )}
        >
          {quorum.reached ? "Hay quórum" : "Sin quórum"}
        </Badge>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-semibold tabular-nums">
          {percent(quorum.presentPercent)}
        </span>
        <span className="text-sm text-muted-foreground">
          {`presente · se requiere más del ${percent(quorum.requiredPercent)}`}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Coeficiente presente"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={quorum.presentPercent}
        aria-valuetext={`${percent(quorum.presentPercent)} presente`}
        className="relative h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            quorum.reached ? "bg-primary" : "bg-amber-500"
          )}
          style={{ width: `${fill}%` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 bg-foreground/70"
          style={{ left: `${mark}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
    </section>
  )
}
