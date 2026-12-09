"use client"

import { AuthButton } from "@/components/common/auth-button"
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { cn } from "@/lib/utils"
import {
  NOTICE_STATUS_LABELS,
  type NoticeStatus,
  type NoticesModel,
} from "@/models/convocation-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2, RotateCw } from "lucide-react"

const TONES: Record<NoticeStatus, string> = {
  SENT: "border-primary/30 bg-primary/10 text-primary",
  FAILED: "border-destructive/30 bg-destructive/10 text-destructive",
}

const formatSentAt = (value: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))

interface Props {
  notices: NoticesModel
  canResend: boolean
}

// F2-06: proof of the notice e-mail sent to each owner of the roll.
export function AssemblyNotices({ notices, canResend }: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const busy = loading || isPending
  const total = notices.notices.length

  const handleResend = async () => {
    const result = await run(
      createAssemblyRepo().resendNotices(notices.assemblyId)
    )
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  return (
    <section
      aria-labelledby="notices-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="notices-heading" className="text-base font-semibold">
            Convocatoria por correo
          </h2>
          <p className="text-xs text-muted-foreground">
            {total === 0
              ? "No hay propietarios a quienes enviar la convocatoria."
              : `Enviada a ${notices.sent} de ${total} propietarios` +
                (notices.failed > 0 ? ` · ${notices.failed} fallaron` : "")}
          </p>
        </div>
        {notices.failed > 0 && canResend && (
          <AuthButton
            permissionPath="/asambleas/convocar"
            description="Envía de nuevo los correos que fallaron"
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={handleResend}
          >
            {loading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <RotateCw data-icon="inline-start" />
            )}
            Reenviar fallidas
          </AuthButton>
        )}
      </div>

      {total > 0 && (
        <ul
          aria-busy={busy}
          className={cn(
            "flex max-h-96 flex-col divide-y divide-border overflow-y-auto",
            "rounded-lg border border-border/70 bg-content"
          )}
        >
          {notices.notices.map((notice) => (
            <li
              key={notice.id}
              className="flex items-start justify-between gap-3 px-3 py-2"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium">
                  {notice.fullName}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {notice.email}
                </span>
                {notice.error && (
                  <span className="text-xs text-destructive">
                    {notice.error}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant="outline" className={TONES[notice.status]}>
                  {NOTICE_STATUS_LABELS[notice.status]}
                </Badge>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatSentAt(notice.sentAt)}
                  {notice.attempts > 1 && ` · ${notice.attempts} intentos`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
