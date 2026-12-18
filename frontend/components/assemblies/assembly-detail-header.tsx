import { Title } from "@/components/common/title"
import {
  ASSEMBLY_MODALITY_LABELS,
  type AssemblyModel,
} from "@/models/assembly-model"

import { cn } from "@/lib/utils"
import { ArrowLeft, CalendarClock } from "lucide-react"
import Link from "next/link"
import { AssemblySchedule, assemblyLabel } from "./assembly-schedule"
import { AssemblyRowActions } from "./assembly-row-actions"
import { AssemblyStatusBadge } from "./assembly-status-badge"
import { formatAssemblyDate, formatAssemblyTime } from "@/lib/assembly-schedule"

interface Props {
  assembly: AssemblyModel
}

export function AssemblyDetailHeader({ assembly }: Props) {
  const label = assemblyLabel(assembly)
  return (
    <div className="flex flex-col gap-2">
      <Link
        href="/asambleas"
        className={cn(
          "flex w-fit items-center gap-1 text-sm text-muted-foreground",
          "hover:text-foreground"
        )}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Asambleas
      </Link>
      <div
        className={cn(
          "flex flex-col gap-3",
          "sm:flex-row sm:items-start sm:justify-between"
        )}
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Title className="mb-0">{label}</Title>
            <AssemblyStatusBadge status={assembly.status} />
            <span className="text-xs text-muted-foreground">
              {ASSEMBLY_MODALITY_LABELS[assembly.modality]}
            </span>
          </div>
          <AssemblySchedule assembly={assembly} />
          <SecondCallNote assembly={assembly} />
        </div>
        <AssemblyRowActions assembly={assembly} label={label} large />
      </div>
    </div>
  )
}

// F4-05 (D-043): a meeting without quorum and its second call link each
// other (art. 41).
function SecondCallNote({ assembly }: Props) {
  const linkClass =
    "font-medium text-primary underline-offset-4 hover:underline"
  if (assembly.secondCallOf) {
    return (
      <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
        <CalendarClock
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0"
        />
        <span>
          Decide con dos o más propietarios (art. 41).{" "}
          <Link
            href={`/asambleas/${assembly.secondCallOf}`}
            className={linkClass}
          >
            Ver la primera
          </Link>
        </span>
      </p>
    )
  }
  const next = assembly.secondCall
  if (!next) return null
  return (
    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
      <CalendarClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Segunda convocatoria: {formatAssemblyDate(next.scheduledAt)},{" "}
        {formatAssemblyTime(next.scheduledAt)}{" · "}
        <Link href={`/asambleas/${next.id}`} className={linkClass}>
          Ver
        </Link>
      </span>
    </p>
  )
}
