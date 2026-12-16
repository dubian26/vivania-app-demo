import { Title } from "@/components/common/title"
import {
  ASSEMBLY_MODALITY_LABELS,
  type AssemblyModel,
} from "@/models/assembly-model"
import { cn } from "@/lib/utils"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { AssemblySchedule, assemblyLabel } from "./assembly-schedule"
import { AssemblyRowActions } from "./assembly-row-actions"
import { AssemblyStatusBadge } from "./assembly-status-badge"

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
        </div>
        <AssemblyRowActions assembly={assembly} label={label} large />
      </div>
    </div>
  )
}
