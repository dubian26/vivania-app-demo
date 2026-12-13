import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import {
  CHECK_IN_METHOD_LABELS,
  unitLabel,
  type AttendeesModel,
} from "@/models/desk-model"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 4 })} %`

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

const EMPTY_MESSAGE =
  "Aún no hay asistentes registrados. Escanea el QR de la primera persona."

/** F3-01: people registered at the desk, newest first. */
export function AttendeeList({ data }: { data: AttendeesModel }) {
  const { totals, attendees } = data
  return (
    <section
      aria-labelledby="attendees-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="attendees-heading" className="text-base font-semibold">
          Registrados
        </h2>
        <p className="text-xs text-muted-foreground">
          {`${count(totals.attendees, "persona", "personas")} · `}
          {`${count(totals.units, "unidad", "unidades")} · `}
          {`${percent(totals.coefficient)} del coeficiente`}
        </p>
      </div>
      {attendees.length === 0 ? (
        <p className="px-3 py-4 text-center text-sm text-muted-foreground">
          {EMPTY_MESSAGE}
        </p>
      ) : (
        <ul className="flex flex-col">
          {attendees.map((attendee) => (
            <li
              key={attendee.id}
              className={cn(
                "flex items-start justify-between gap-3 border-b",
                "border-border/60 py-2 last:border-b-0"
              )}
            >
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium break-words">
                  {attendee.fullName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {attendee.units.map(unitLabel).join(", ")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {`${formatAssemblyTime(attendee.registeredAt)} · ` +
                    `${CHECK_IN_METHOD_LABELS[attendee.method]} · ` +
                    attendee.registeredName}
                </span>
              </div>
              <span className="shrink-0 text-sm tabular-nums">
                {percent(attendee.coefficient)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
