import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  AGENDA_ITEM_STATUS_LABELS,
  type AgendaItemStatus,
} from "@/models/agenda-model"
import { CircleCheck, CirclePlay } from "lucide-react"

const TONES: Record<AgendaItemStatus, string> = {
  PENDING: "border-border bg-muted text-muted-foreground",
  IN_PROGRESS: cn(
    "border-amber-500/40 bg-amber-500/10 text-amber-700",
    "dark:text-amber-400"
  ),
  FINISHED: "border-primary/30 bg-primary/10 text-primary",
}

// F3-08: progress of an agenda item on the day of the assembly.
export function AgendaItemStatusBadge({
  status,
}: {
  status: AgendaItemStatus
}) {
  return (
    <Badge variant="outline" className={TONES[status]}>
      {status === "IN_PROGRESS" && <CirclePlay data-icon="inline-start" />}
      {status === "FINISHED" && <CircleCheck data-icon="inline-start" />}
      {AGENDA_ITEM_STATUS_LABELS[status]}
    </Badge>
  )
}
