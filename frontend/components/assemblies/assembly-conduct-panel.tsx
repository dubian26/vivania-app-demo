"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { AuthButton } from "@/components/common/auth-button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import {
  agendaStep,
  conductActions,
  type ConductAction,
} from "@/lib/assembly-conduct"
import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import type { AgendaItemModel, AgendaModel } from "@/models/agenda-model"
import type { AssemblyModel } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  CircleCheck,
  CirclePlay,
  CircleStop,
  DoorOpen,
  Loader2,
  Pause,
  Play,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"
import { AgendaItemStatusBadge } from "./agenda-item-status-badge"

const ICONS: Record<ConductAction["key"], LucideIcon> = {
  OPEN_REGISTRATION: DoorOpen,
  START: Play,
  SUSPEND: Pause,
  RESUME: Play,
  FINISH_NO_QUORUM: CircleStop,
  FINISH: CircleStop,
}

const STATUS_TEXT: Record<AssemblyModel["status"], string> = {
  DRAFT: "La asamblea aún no se ha convocado.",
  CONVENED:
    "Convocada. El día de la asamblea, abre el registro de asistencia.",
  REGISTRATION:
    "Registro abierto. Con quórum, inicia la asamblea; si no se alcanza, " +
    "finalízala sin quórum.",
  IN_PROGRESS: "En curso. Trata los puntos en orden, uno a la vez.",
  SUSPENDED: "Suspendida. Reanúdala para seguir con los puntos.",
  FINISHED: "La asamblea finalizó.",
}

const NO_QUORUM_NOTICE =
  "Para iniciar, el coeficiente presente debe superar el quórum del " +
  "reglamento. El botón se habilita cuando la mesa lo alcance."

const LOCK_NOTICE =
  "El orden del día se puede ajustar hasta que termine el primer punto; " +
  "después queda fijo."

interface Props {
  assembly: AssemblyModel
  agenda: AgendaModel
  // F3-04 (D-031): without quorum the assembly cannot start.
  quorumReached?: boolean
  // Injected by tests; the page uses the request time.
  now?: Date
}

const timeOf = (instant: string | null) =>
  instant ? formatAssemblyTime(instant) : null

/**
 * F3-08 (D-029): the moderator opens the registration, starts, suspends,
 * resumes and finishes the assembly, and moves through its agenda.
 */
export function AssemblyConductPanel({
  assembly,
  agenda,
  quorumReached = true,
  now,
}: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [confirming, setConfirming] = useState<ConductAction | null>(null)

  const items = agenda.items
  const actions = conductActions(assembly, items, now ?? new Date())
  const step = agendaStep(items)
  const busy = loading || isPending
  const inProgress = assembly.status === "IN_PROGRESS"

  const apply = async (promise: Promise<{ message: string } | undefined>) => {
    const result = await run(promise)
    if (!result) return false
    showMessage(result.message)
    refresh()
    return true
  }

  const handleConfirm = async () => {
    if (!confirming) return
    const repo = createAssemblyRepo()
    const done = await apply(repo.transition(assembly.id, confirming.status))
    if (done) setConfirming(null)
  }

  const startItem = (item: AgendaItemModel) =>
    void apply(createAssemblyRepo().startAgendaItem(assembly.id, item.id))
  const finishItem = (item: AgendaItemModel) =>
    void apply(createAssemblyRepo().finishAgendaItem(assembly.id, item.id))

  const started = timeOf(assembly.startedAt)
  const finished = timeOf(assembly.finishedAt)

  return (
    <>
      <section
        aria-labelledby="conduct-status-heading"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
        )}
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="conduct-status-heading" className="text-base font-semibold">
            Estado
          </h2>
          <p className="text-sm text-muted-foreground">
            {STATUS_TEXT[assembly.status]}
          </p>
          {(started || finished) && (
            <p className="text-xs text-muted-foreground">
              {started && `Inicio: ${started}`}
              {started && finished && " · "}
              {finished && `Fin: ${finished}`}
            </p>
          )}
        </div>
        {!quorumReached && actions.some((a) => a.key === "START") && (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            {NO_QUORUM_NOTICE}
          </p>
        )}
        {actions.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {actions.map((action) => {
              const Icon = ICONS[action.key]
              const variant = action.destructive
                ? "destructive"
                : action.primary
                  ? "default"
                  : "outline"
              return (
                <AuthButton
                  key={action.key}
                  permissionPath="/asambleas/conducir"
                  type="button"
                  variant={variant}
                  className="w-full sm:w-auto"
                  disabled={
                    busy || (action.key === "START" && !quorumReached)
                  }
                  onClick={() => setConfirming(action)}
                >
                  <Icon data-icon="inline-start" />
                  {action.label}
                </AuthButton>
              )
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="conduct-agenda-heading"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
        )}
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="conduct-agenda-heading" className="text-base font-semibold">
            Orden del día
          </h2>
          <p className="text-xs text-muted-foreground">
            {`${step.finished} de ${items.length} puntos terminados`}
          </p>
        </div>
        {agenda.editable && assembly.status !== "DRAFT" && (
          <p
            className={cn(
              "rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
            )}
          >
            {LOCK_NOTICE}
          </p>
        )}
        {items.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            El orden del día no tiene puntos.
          </p>
        ) : (
          <ol aria-busy={busy} className="flex flex-col gap-2">
            {items.map((item) => {
              const current = item.id === step.current?.id
              const next = !step.current && item.id === step.next?.id
              const itemStart = timeOf(item.startedAt)
              const itemEnd = timeOf(item.finishedAt)
              return (
                <li
                  key={item.id}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex flex-col gap-2 rounded-lg border p-3",
                    "sm:flex-row sm:items-center",
                    current
                      ? "border-amber-500/50 bg-amber-500/5"
                      : "border-border/70 bg-content",
                    item.status === "FINISHED" && "opacity-80"
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center",
                        "rounded-full bg-primary/10 text-sm font-semibold",
                        "text-primary"
                      )}
                    >
                      {item.position}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <h3 className="text-sm leading-5 font-medium break-words">
                        <span className="sr-only">{`${item.position}. `}</span>
                        {item.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <AgendaItemStatusBadge status={item.status} />
                        {itemStart && (
                          <span className="text-xs text-muted-foreground">
                            {itemEnd
                              ? `${itemStart} – ${itemEnd}`
                              : `Desde las ${itemStart}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {current && (
                    <AuthButton
                      permissionPath="/asambleas/conducir"
                      type="button"
                      size="sm"
                      className="w-full sm:w-auto"
                      disabled={busy || !inProgress}
                      description={
                        inProgress ? undefined : "Reanuda la asamblea primero"
                      }
                      onClick={() => finishItem(item)}
                    >
                      <CircleCheck data-icon="inline-start" />
                      Terminar punto
                    </AuthButton>
                  )}
                  {next && inProgress && (
                    <AuthButton
                      permissionPath="/asambleas/conducir"
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full sm:w-auto"
                      disabled={busy}
                      onClick={() => startItem(item)}
                    >
                      <CirclePlay data-icon="inline-start" />
                      Iniciar punto
                    </AuthButton>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming?.label}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.confirm}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={confirming?.destructive ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              {confirming?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
