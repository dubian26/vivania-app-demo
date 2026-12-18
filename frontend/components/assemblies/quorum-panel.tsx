"use client"

import { House, LogOut, UserX, Users, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { useConductView } from "@/contexts/conduct-view"
import { cn } from "@/lib/utils"
import type { QuorumModel } from "@/models/desk-model"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

// F4-05 (art. 41): a second call needs two or more owners.
function quorumGoal(quorum: QuorumModel) {
  if (quorum.secondCall) {
    return (
      count(quorum.owners, "propietario", "propietarios") +
      " · se requieren al menos 2"
    )
  }
  return "presente · se requiere más del " + percent(quorum.requiredPercent)
}

/**
 * F3-04 (D-031): coefficient present against the roll, with the
 * threshold of the rules marked on the bar.
 */
export function QuorumPanel({ quorum }: { quorum: QuorumModel }) {
  const { simple } = useConductView()
  const fill = Math.min(100, Math.max(0, quorum.presentPercent))
  const mark = Math.min(100, Math.max(0, quorum.requiredPercent))
  const showMark = !quorum.secondCall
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
          {simple && (
            <span className="text-2xl tabular-nums">
              {percent(quorum.presentPercent)}
            </span>
          )}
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
      {!simple && (
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl font-semibold tabular-nums">
            {percent(quorum.presentPercent)}
          </span>
          <span className="text-sm text-muted-foreground">
            {quorumGoal(quorum)}
          </span>
        </div>
      )}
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
        {showMark && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-foreground/70"
            style={{ left: `${mark}%` }}
          />
        )}
      </div>
      {simple ? (
        <QuorumFigures quorum={quorum} />
      ) : (
        <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
      )}
    </section>
  )
}

interface Figure {
  icon: LucideIcon
  value: number | string
  label: string
}

// D-037: the same details as icons with their number.
function QuorumFigures({ quorum }: { quorum: QuorumModel }) {
  const goal = quorum.secondCall
    ? {
        title: "Segunda convocatoria: se requieren al menos 2 propietarios",
        text: `${quorum.owners} de 2 propietarios`,
      }
    : {
        title: `Se requiere más del ${percent(quorum.requiredPercent)}`,
        text: `Meta > ${percent(quorum.requiredPercent)}`,
      }
  const figures: Figure[] = [
    {
      icon: Users,
      value: quorum.attendees,
      label: count(quorum.attendees, "persona", "personas"),
    },
    {
      icon: House,
      value: quorum.units,
      label: count(quorum.units, "unidad", "unidades"),
    },
  ]
  if (quorum.left > 0) {
    figures.push({
      icon: LogOut,
      value: quorum.left,
      label: count(quorum.left, "se retiró", "se retiraron"),
    })
  }
  if (quorum.absent > 0) {
    figures.push({
      icon: UserX,
      value: quorum.absent,
      label: count(quorum.absent, "ausente", "ausentes"),
    })
  }
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 text-sm",
        "text-muted-foreground"
      )}
    >
      {figures.map((figure) => {
        const Icon = figure.icon
        return (
          <li
            key={figure.label}
            title={figure.label}
            className="flex items-center gap-1 tabular-nums"
          >
            <Icon aria-hidden="true" className="size-4" />
            <span aria-hidden="true">{figure.value}</span>
            <span className="sr-only">{figure.label}</span>
          </li>
        )
      })}
      <li title={goal.title} className="ml-auto text-xs tabular-nums">
        {goal.text}
      </li>
    </ul>
  )
}
