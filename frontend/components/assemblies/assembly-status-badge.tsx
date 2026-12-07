import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_STATUS_LABELS,
  type AssemblyStatus,
} from "@/models/assembly-model"

const TONES: Record<AssemblyStatus, string> = {
  DRAFT: "border-border bg-muted text-muted-foreground",
  CONVENED: "border-primary/30 bg-primary/10 text-primary",
  REGISTRATION: "border-sky-500/30 bg-sky-500/10 text-sky-700",
  IN_PROGRESS: "border-amber-500/40 bg-amber-500/10 text-amber-700",
  SUSPENDED: "border-destructive/30 bg-destructive/10 text-destructive",
  FINISHED: "border-border bg-transparent text-muted-foreground",
}

const DARK_TONES: Partial<Record<AssemblyStatus, string>> = {
  REGISTRATION: "dark:text-sky-400",
  IN_PROGRESS: "dark:text-amber-400",
}

export function AssemblyStatusBadge({ status }: { status: AssemblyStatus }) {
  return (
    <Badge variant="outline" className={cn(TONES[status], DARK_TONES[status])}>
      {ASSEMBLY_STATUS_LABELS[status]}
    </Badge>
  )
}
