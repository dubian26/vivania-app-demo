import { formatCoefficient } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import type { RollModel } from "@/models/convocation-model"
import { UNIT_TYPE_LABELS } from "@/models/unit-model"
import { Users } from "lucide-react"

const unitName = (tower: string, number: string) =>
  tower ? `${tower} - ${number}` : number

const formatFrozenAt = (value: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))

// F2-09: roll frozen when convening; later unit changes do not alter it.
export function AssemblyRoll({ roll }: { roll: RollModel }) {
  return (
    <section
      aria-labelledby="roll-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="roll-heading" className="text-base font-semibold">
          Padrón congelado
        </h2>
        <p className="text-xs text-muted-foreground">
          {roll.frozenAt
            ? `Copia de las unidades y sus propietarios al convocar ` +
              `(${formatFrozenAt(roll.frozenAt)}). Los cambios posteriores ` +
              "en unidades no lo alteran."
            : "Se congela al convocar la asamblea."}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Unidades", String(roll.totalUnits)],
          ["Coeficiente", formatCoefficient(roll.totalCoefficient)],
          ["Sin propietario", String(roll.unitsWithoutOwner)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-muted/60 px-2 py-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <ul
        className={cn(
          "flex max-h-96 flex-col divide-y divide-border overflow-y-auto",
          "rounded-lg border border-border/70 bg-content"
        )}
      >
        {roll.units.map((unit) => (
          <li
            key={unit.id}
            className="flex items-start justify-between gap-3 px-3 py-2"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-medium">
                {unitName(unit.tower, unit.number)}
                <span
                  className={cn(
                    "ml-2 text-xs font-normal text-muted-foreground"
                  )}
                >
                  {UNIT_TYPE_LABELS[unit.type]}
                </span>
              </span>
              <span
                className={cn(
                  "flex items-center gap-1.5 text-xs",
                  unit.owners.length === 0
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-muted-foreground"
                )}
              >
                <Users aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">
                  {unit.owners.length === 0
                    ? "Sin propietario: nadie vota por esta unidad"
                    : unit.owners.map((owner) => owner.fullName).join(", ")}
                </span>
              </span>
            </div>
            <span className="shrink-0 text-sm tabular-nums">
              {formatCoefficient(unit.coefficient)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
