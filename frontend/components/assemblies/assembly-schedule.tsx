import { formatAssemblyDate, formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_TYPE_LABELS,
  type AssemblyModel,
} from "@/models/assembly-model"
import { CalendarDays, Clock, MapPin } from "lucide-react"

// F4-05: a second call says so in its name (D-043).
export function assemblyLabel(
  assembly: Pick<AssemblyModel, "type" | "secondCallOf">
) {
  const label = `Asamblea ${ASSEMBLY_TYPE_LABELS[assembly.type].toLowerCase()}`
  return assembly.secondCallOf ? `${label} (segunda convocatoria)` : label
}

// Date, time and place in Colombia time; shared with the detail page.
export function AssemblySchedule({
  assembly,
}: {
  assembly: Pick<AssemblyModel, "scheduledAt" | "location">
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 text-sm text-muted-foreground",
        "sm:flex-row sm:flex-wrap sm:gap-x-4"
      )}
    >
      <span className="flex items-center gap-1.5">
        <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="first-letter:uppercase">
          {formatAssemblyDate(assembly.scheduledAt)}
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        <Clock aria-hidden="true" className="size-3.5 shrink-0" />
        {formatAssemblyTime(assembly.scheduledAt)}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate">{assembly.location}</span>
      </span>
    </div>
  )
}
