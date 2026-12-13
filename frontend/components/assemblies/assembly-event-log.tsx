import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_EVENT_LABELS,
  type AssemblyEventModel,
} from "@/models/assembly-model"

const EMPTY_MESSAGE =
  "Aún no hay movimientos. Aquí quedará cada paso de la asamblea con la " +
  "hora y quién lo hizo."

// F3-08: log of the day of the assembly (evidence for the minutes).
export function AssemblyEventLog({
  events,
}: {
  events: AssemblyEventModel[]
}) {
  return (
    <section
      aria-labelledby="assembly-log-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="assembly-log-heading" className="text-base font-semibold">
          Bitácora
        </h2>
        <p className="text-xs text-muted-foreground">
          Hora de Colombia. Sirve de evidencia para el acta.
        </p>
      </div>
      {events.length === 0 ? (
        <p className="px-3 py-4 text-center text-sm text-muted-foreground">
          {EMPTY_MESSAGE}
        </p>
      ) : (
        <ol className="flex flex-col">
          {events.map((event) => (
            <li
              key={event.id}
              className={cn(
                "flex gap-3 border-b border-border/60 py-2 last:border-b-0"
              )}
            >
              <time
                dateTime={event.at}
                className={cn(
                  "w-20 shrink-0 text-xs text-muted-foreground tabular-nums"
                )}
              >
                {formatAssemblyTime(event.at)}
              </time>
              <div className="flex min-w-0 flex-col">
                <p className="text-sm break-words">
                  {ASSEMBLY_EVENT_LABELS[event.type]}
                  {event.itemTitle && (
                    <span className="text-muted-foreground">
                      {` «${event.itemTitle}»`}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {event.userName}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
