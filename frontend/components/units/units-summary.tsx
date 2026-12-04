import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  COEFFICIENT_TOLERANCE,
  formatArea,
  formatCoefficient,
} from "@/lib/number-format"
import { CoefficientsRecalcButton } from "./coefficients-recalc-dialog"
import { UNIT_TYPE_LABELS, type UnitSummaryModel } from "@/models/unit-model"
import {
  AlertTriangle,
  CheckCircle2,
  DoorOpen,
  Percent,
  Ruler,
} from "lucide-react"

const RECALC_TIP = "Usa «Recalcular por área» para repartirlo."

// Units saved with coefficient 0 while the registry is being built.
const pendingMessage = (count: number) => {
  const units =
    count === 1
      ? "1 unidad activa sin coeficiente (0 %)"
      : `${count} unidades activas sin coeficiente (0 %)`
  return (
    `Hay ${units}. Cuando termines de registrar las unidades, usa ` +
    "«Recalcular por área» para repartir el 100 %."
  )
}

interface Props {
  summary: UnitSummaryModel
}

// Health of the condominium registry: the active coefficients must add up to
// exactly 100% before assemblies can compute quorum reliably.
export function UnitsSummary({ summary }: Props) {
  const total = summary.totalCoefficient
  const diff = Math.round((100 - total) * 1_000_000) / 1_000_000
  const sumComplete = Math.abs(diff) <= COEFFICIENT_TOLERANCE
  const over = diff < -COEFFICIENT_TOLERANCE
  const pending = summary.pendingUnits > 0
  const complete = sumComplete && !pending
  const progress = Math.min(total, 100)
  const missing = formatCoefficient(diff)
  const surplus = formatCoefficient(Math.abs(diff))

  let barColor = "bg-amber-500"
  let status = "Incompleta"
  let message = `Falta asignar ${missing} para completar el 100%. ${RECALC_TIP}`
  if (over) {
    barColor = "bg-destructive"
    status = "Supera el 100%"
    message = `Sobra ${surplus}. Revisa los coeficientes.`
  } else if (pending) {
    status = "Pendiente"
    message = pendingMessage(summary.pendingUnits)
  } else if (complete) {
    barColor = "bg-primary"
    message = "Las unidades activas suman el 100% de la copropiedad."
  }

  return (
    <section
      aria-label="Resumen de unidades"
      className="grid grid-cols-2 gap-3 xl:grid-cols-3"
    >
      <Card className="col-span-2 flex flex-col gap-3 p-4 xl:col-span-1">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Percent className="size-4 text-primary" aria-hidden="true" />
            Suma de coeficientes
          </p>
          {complete ? (
            <span
              className={cn(
                "flex items-center gap-1",
                "text-xs font-medium text-primary"
              )}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" /> Completa
            </span>
          ) : (
            <span
              className={cn(
                "flex items-center gap-1 text-xs font-medium",
                over ? "text-destructive" : "text-amber-600 dark:text-amber-400"
              )}
            >
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              {status}
            </span>
          )}
        </div>
        <p className="text-2xl font-semibold tabular-nums">
          {formatCoefficient(total)}
        </p>
        <div
          className="h-2 overflow-hidden rounded-full bg-primary/10"
          role="progressbar"
          aria-label="Porcentaje de coeficientes asignados"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Number(progress.toFixed(2))}
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width]",
              "motion-reduce:transition-none",
              barColor
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            role={complete ? undefined : "status"}
            className={cn(
              "text-xs text-muted-foreground",
              !complete && "text-amber-700 dark:text-amber-400",
              over && "text-destructive dark:text-destructive"
            )}
          >
            {message}
          </p>
          <CoefficientsRecalcButton highlight={!complete} />
        </div>
      </Card>

      <Card className="flex min-w-0 flex-col gap-2 p-3 sm:p-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <DoorOpen className="size-4 text-primary" aria-hidden="true" />
          Unidades activas
        </p>
        <p className="text-xl font-semibold tabular-nums sm:text-2xl">
          {summary.activeUnits}
          <span className="text-sm font-normal text-muted-foreground">
            {" "}
            de {summary.totalUnits}
          </span>
        </p>
        {summary.byType.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Unidades por tipo">
            {summary.byType.map((group) => (
              <li
                key={group.type}
                className={cn(
                  "rounded-full bg-muted px-2 py-0.5 text-xs",
                  "text-muted-foreground"
                )}
              >
                {UNIT_TYPE_LABELS[group.type]}:{" "}
                <span className="font-medium text-foreground">
                  {group.count}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex min-w-0 flex-col gap-2 p-3 sm:p-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Ruler className="size-4 text-primary" aria-hidden="true" />
          Área privada total
        </p>
        <p className="text-xl font-semibold tabular-nums sm:text-2xl">
          {formatArea(summary.totalArea)}
        </p>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Suma del área de las unidades activas.
        </p>
      </Card>
    </section>
  )
}
