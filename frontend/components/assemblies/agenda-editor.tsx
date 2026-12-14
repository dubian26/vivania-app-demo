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
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { cn } from "@/lib/utils"
import {
  majorityLabel,
  type AgendaItemModel,
  type AgendaModel,
  type MajorityType,
} from "@/models/agenda-model"
import type { AssemblyStatus } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  ArrowDown,
  ArrowUp,
  ListPlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Vote,
} from "lucide-react"
import { useState } from "react"
import { AgendaItemDialog } from "./agenda-item-dialog"
import { AgendaItemStatusBadge } from "./agenda-item-status-badge"

const EMPTY_MESSAGE =
  "El orden del día está vacío. Empieza con «Puntos habituales» " +
  "(quórum, aprobación del orden del día, presidente y secretario, " +
  "comisión del acta) o agrega un punto."
const CONVENED_MESSAGE =
  "La asamblea ya fue convocada. Al iniciarla puede decidir agregar, " +
  "quitar o reordenar puntos; los cambios se permiten hasta que termine " +
  "el primer punto."
const LOCKED_MESSAGE =
  "El orden del día ya no cambia: la asamblea terminó su primer punto."
const FINISHED_MESSAGE =
  "La asamblea finalizó: el orden del día ya no cambia."
const LOCKED_HINT = "Ya no se puede modificar"
const STARTED_HINT = "Este punto ya se empezó a tratar"

const MAJORITY_TONES: Record<MajorityType, string> = {
  SIMPLE: "border-primary/30 bg-primary/10 text-primary",
  QUALIFIED: cn(
    "border-amber-500/40 bg-amber-500/10 text-amber-700",
    "dark:text-amber-400"
  ),
}

interface Props {
  agenda: AgendaModel
  status: AssemblyStatus
}

export function AgendaEditor({ agenda, status }: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AgendaItemModel | null>(null)
  const [removing, setRemoving] = useState<AgendaItemModel | null>(null)

  const { assemblyId, editable, items } = agenda
  const busy = loading || isPending
  const percent = agenda.qualifiedMajorityPercent
  const votedCount = items.filter((item) => item.vote).length

  const apply = async (promise: Promise<{ message: string } | undefined>) => {
    const result = await run(promise)
    if (!result) return false
    showMessage(result.message)
    refresh()
    return true
  }

  // F3-08: a started item keeps its place and content (D-029).
  const started = (index: number) =>
    index >= 0 && index < items.length && items[index].status !== "PENDING"

  const move = (index: number, offset: number) => {
    const ids = items.map((item) => item.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + offset, 0, moved)
    void apply(createAssemblyRepo().reorderAgenda(assemblyId, ids))
  }

  const handleUsual = () =>
    void apply(createAssemblyRepo().addUsualAgendaItems(assemblyId))

  const handleRemove = async () => {
    if (!removing) return
    const repo = createAssemblyRepo()
    const done = await apply(repo.deleteAgendaItem(assemblyId, removing.id))
    if (done) setRemoving(null)
  }

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (item: AgendaItemModel) => {
    setEditing(item)
    setDialogOpen(true)
  }

  const lockedHint = editable ? undefined : LOCKED_HINT
  const notice = status === "FINISHED"
    ? FINISHED_MESSAGE
    : !editable
    ? LOCKED_MESSAGE
    : status !== "DRAFT"
      ? CONVENED_MESSAGE
      : null

  return (
    <section
      aria-labelledby="agenda-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="agenda-heading" className="text-base font-semibold">
            Orden del día
          </h2>
          <p className="text-xs text-muted-foreground">
            {items.length === 1 ? "1 punto" : `${items.length} puntos`}
            {" · "}
            {votedCount === 1 ? "1 votación" : `${votedCount} votaciones`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AuthButton
            permissionPath="/asambleas/editar"
            description={lockedHint ?? "Agrega los puntos de toda asamblea"}
            type="button"
            variant="outline"
            size="sm"
            disabled={!editable || busy}
            onClick={handleUsual}
          >
            <ListPlus data-icon="inline-start" />
            Puntos habituales
          </AuthButton>
          <AuthButton
            permissionPath="/asambleas/editar"
            description={lockedHint}
            type="button"
            size="sm"
            disabled={!editable || busy}
            onClick={openCreate}
          >
            <Plus data-icon="inline-start" />
            Nuevo punto
          </AuthButton>
        </div>
      </div>

      {notice && (
        <p
          className={cn(
            "rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
          )}
        >
          {notice}
        </p>
      )}

      {items.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          {EMPTY_MESSAGE}
        </p>
      ) : (
        <ol aria-busy={busy} className="flex flex-col gap-2">
          {items.map((item, index) => (
            <li
              key={item.id}
              className={cn(
                "flex items-start gap-3 rounded-lg border border-border/70",
                "bg-content p-3"
              )}
            >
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
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="text-sm leading-5 font-medium break-words">
                  <span className="sr-only">{`${item.position}. `}</span>
                  {item.title}
                </h3>
                {item.status !== "PENDING" && (
                  <div>
                    <AgendaItemStatusBadge status={item.status} />
                  </div>
                )}
                {item.description && (
                  <p
                    className={cn(
                      "text-sm whitespace-pre-line text-muted-foreground"
                    )}
                  >
                    {item.description}
                  </p>
                )}
                {item.vote && (
                  <div className="flex flex-col gap-1.5 pt-0.5">
                    <p className="text-sm break-words">{item.vote.question}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={MAJORITY_TONES[item.vote.majority]}
                      >
                        <Vote data-icon="inline-start" />
                        {majorityLabel(item.vote.majority, percent)}
                      </Badge>
                      <span
                        className={cn(
                          "text-xs break-words text-muted-foreground"
                        )}
                      >
                        {item.vote.options?.length
                          ? [...item.vote.options, "Abstención"].join(" · ")
                          : "Sí · No · Abstención"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              {editable && (
                <div
                  className={cn(
                    "grid shrink-0 grid-cols-2 gap-1",
                    "sm:flex sm:items-center"
                  )}
                >
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description="Subir"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Subir el punto ${item.position}`}
                    disabled={
                      busy || index === 0 || started(index - 1) ||
                      started(index)
                    }
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </AuthButton>
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description="Bajar"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Bajar el punto ${item.position}`}
                    disabled={
                      busy || index === items.length - 1 || started(index)
                    }
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </AuthButton>
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description={started(index) ? STARTED_HINT : "Editar"}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Editar el punto ${item.position}`}
                    disabled={busy || started(index)}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil aria-hidden="true" />
                  </AuthButton>
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description={started(index) ? STARTED_HINT : "Eliminar"}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Eliminar el punto ${item.position}`}
                    disabled={busy || started(index)}
                    onClick={() => setRemoving(item)}
                  >
                    <Trash2 aria-hidden="true" />
                  </AuthButton>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <AgendaItemDialog
        open={dialogOpen}
        assemblyId={assemblyId}
        qualifiedPercent={percent}
        item={editing}
        onOpenChange={setDialogOpen}
        onSaved={() => refresh()}
      />

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar punto</AlertDialogTitle>
            <AlertDialogDescription>
              {`Se quitará «${removing?.title ?? ""}» del orden del día ` +
                "y los demás puntos se renumeran."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
