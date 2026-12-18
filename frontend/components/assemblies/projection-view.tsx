"use client"

import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { assemblyLabel } from "@/components/assemblies/assembly-schedule"
import { RoomQr } from "@/components/assemblies/verification-panel"
import {
  OUTCOME,
  outcomeOf,
  keepPercent,
  rejectionReason,
  weightText,
} from "@/components/assemblies/voting-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAssemblyLive } from "@/hooks/use-assembly-live"
import { cn } from "@/lib/utils"
import {
  majorityLabel,
  VOTE_OPTION_LABELS,
  type AgendaItemModel,
  type AgendaModel,
} from "@/models/agenda-model"
import type { AssemblyModel } from "@/models/assembly-model"
import type { QuorumModel } from "@/models/desk-model"
import type { VerificationsModel, VotingModel } from "@/models/presence-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { ArrowLeft, Expand, Shrink, Vote } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useState, type ReactNode } from "react"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

const STATUS_TEXT: Partial<Record<AssemblyModel["status"], string>> = {
  REGISTRATION:
    "Registro de asistencia abierto. Pasa por la mesa con tu código QR.",
  SUSPENDED: "Asamblea suspendida. Se reanudará en breve.",
  FINISHED: "Asamblea finalizada. Gracias por asistir.",
}

function useClock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    const tick = () => setNow(new Date())
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, 15_000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [])
  return now?.toLocaleTimeString("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Bogota",
  })
}

function useFullscreen() {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
  }
  return { full, toggle }
}

// F4-05 (art. 41): a second call needs two or more owners.
function goalText(quorum: QuorumModel) {
  if (!quorum.secondCall) {
    return `Se requiere más del ${percent(quorum.requiredPercent)}`
  }
  return (
    count(quorum.owners, "propietario", "propietarios") +
    " de al menos 2"
  )
}

function QuorumBlock({ quorum }: { quorum: QuorumModel }) {
  const fill = Math.min(100, Math.max(0, quorum.presentPercent))
  const mark = Math.min(100, Math.max(0, quorum.requiredPercent))
  return (
    <section aria-label="Quórum" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Quórum</h2>
        <Badge
          variant="outline"
          className={cn(
            "h-8 px-3 text-base",
            quorum.reached
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-amber-500/40 bg-amber-500/10 text-amber-800 " +
                  "dark:text-amber-300"
          )}
        >
          {quorum.reached ? "Hay quórum" : "Sin quórum"}
        </Badge>
      </div>
      <p className="text-7xl font-semibold tabular-nums">
        {percent(quorum.presentPercent)}
      </p>
      <div className="relative h-4 rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            quorum.reached ? "bg-primary" : "bg-amber-500"
          )}
          style={{ width: `${fill}%` }}
        />
        {!quorum.secondCall && (
          <div
            aria-hidden="true"
            className="absolute -top-1 h-6 w-0.5 bg-foreground"
            style={{ left: `${mark}%` }}
          />
        )}
      </div>
      <p className="text-lg text-muted-foreground">
        {goalText(quorum) +
          ` · ${count(quorum.attendees, "persona", "personas")} · ` +
          count(quorum.units, "unidad", "unidades")}
      </p>
    </section>
  )
}

function AgendaBlock({ items }: { items: AgendaItemModel[] }) {
  return (
    <section aria-label="Orden del día" className="flex flex-col gap-2">
      <h2 className="text-2xl font-semibold">Orden del día</h2>
      <ol className="flex flex-col gap-1 text-lg">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex gap-3 rounded-lg px-3 py-1.5",
              item.status === "IN_PROGRESS" &&
                "bg-primary/10 font-semibold text-primary",
              item.status === "FINISHED" && "text-muted-foreground"
            )}
          >
            <span className="w-6 shrink-0 text-right tabular-nums">
              {item.position}
            </span>
            <span className={cn(item.status === "FINISHED" && "line-through")}>
              {item.title}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

// Answers of a voting with their labels, Abstención last (D-034).
const answersOf = (voting: VotingModel) =>
  voting.options.length > 0
    ? [...voting.options, VOTE_OPTION_LABELS.ABSTAIN]
    : [
        VOTE_OPTION_LABELS.YES,
        VOTE_OPTION_LABELS.NO,
        VOTE_OPTION_LABELS.ABSTAIN,
      ]

function OpenVoting({
  voting,
  percentOf,
}: {
  voting: VotingModel
  percentOf: number
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-xl font-semibold text-primary">
        <Vote aria-hidden="true" className="size-6" />
        {`Votación abierta · Punto ${voting.itemPosition}`}
      </p>
      <p className="text-4xl leading-tight font-semibold">{voting.question}</p>
      <p className="text-xl text-muted-foreground">
        {majorityLabel(voting.majority, percentOf)}
      </p>
      <ul className="flex flex-wrap gap-2">
        {answersOf(voting).map((answer) => (
          <li
            key={answer}
            className="rounded-full border border-border px-4 py-1.5 text-xl"
          >
            {answer}
          </li>
        ))}
      </ul>
      <p className="text-2xl font-medium tabular-nums" aria-live="polite">
        {`${count(voting.voters, "persona votó", "personas votaron")}. ` +
          "Vota desde tu celular."}
      </p>
    </div>
  )
}

function ResultBars({ voting }: { voting: VotingModel }) {
  const r = voting.result!
  const values =
    voting.options.length > 0
      ? [...r.options, r.abstain]
      : [r.yes, r.no, r.abstain]
  const labels = answersOf(voting)
  const scale = Math.max(r.base, ...values, 1)
  const mark = Math.min(100, (r.required / scale) * 100)
  const outcome = outcomeOf(voting)
  const winner =
    voting.options.length > 0 && r.winner !== null
      ? r.winner
      : voting.options.length === 0 && r.approved
        ? 0
        : null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xl font-semibold text-muted-foreground">
          {`Resultado · Punto ${voting.itemPosition}`}
        </p>
        {outcome && (
          <Badge
            variant="outline"
            className={cn("h-9 px-4 text-lg", OUTCOME[outcome].className)}
          >
            {OUTCOME[outcome].label}
          </Badge>
        )}
      </div>
      <p className="text-3xl leading-tight font-semibold">{voting.question}</p>
      <ul className="flex flex-col gap-3">
        {values.map((value, index) => (
          <li key={labels[index]} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-xl">
              <span className={cn(index === winner && "font-semibold")}>
                {labels[index]}
              </span>
              <span className="tabular-nums">
                {weightText(value, voting.basis)}
              </span>
            </div>
            <div className="relative h-5 rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  index === winner ? "bg-primary" : "bg-foreground/30"
                )}
                style={{ width: `${(value / scale) * 100}%` }}
              />
              <div
                aria-hidden="true"
                className="absolute -top-1 h-7 w-0.5 bg-foreground"
                style={{ left: `${mark}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {rejectionReason(voting) && (
        <p className="text-xl text-destructive">
          {keepPercent(rejectionReason(voting)!)}
        </p>
      )}
      <p className="text-lg text-muted-foreground">
        {`La línea marca la mayoría: ${
          voting.majority === "QUALIFIED"
            ? `al menos ${weightText(r.required, voting.basis)} del total`
            : `más de ${weightText(r.required, voting.basis)}`
        }. ${count(r.voters, "persona votó", "personas votaron")}.` +
          (r.noQuorum ? " Se cerró sin quórum: no tiene efecto." : "")}
      </p>
    </div>
  )
}

interface Props {
  assembly: AssemblyModel
  agenda: AgendaModel
  quorum: QuorumModel
  votings: VotingModel[]
  verifications: VerificationsModel
}

/**
 * F3-11: what the room sees on the projector. Quorum, agenda, the room
 * QR while a presence check is open, the open voting (participation
 * only) and, once closed, its totals (D-033: never who voted what).
 */
export function ProjectionView({
  assembly,
  agenda,
  quorum: initialQuorum,
  votings,
  verifications,
}: Props) {
  const quorum = useAssemblyLive(initialQuorum)
  const { refresh } = useRouteTransition()
  const clock = useClock()
  const { full, toggle } = useFullscreen()

  const current = agenda.items.find((item) => item.status === "IN_PROGRESS")
  const open = votings.find((voting) => voting.closedAt === null)
  const closed = votings.filter((voting) => voting.closedAt !== null)
  const last = closed.at(-1)
  // The last result stays until the next item starts.
  const shownResult =
    !open && last && (!current || last.itemId === current.id) ? last : null
  const check = verifications.current
  const percentOf = agenda.qualifiedMajorityPercent

  const handleEnd = useCallback(() => {
    void createAssemblyRepo()
      .listVerifications(assembly.id)
      .catch(() => undefined)
      .finally(refresh)
  }, [assembly.id, refresh])

  let stage: ReactNode
  if (open || check) {
    stage = (
      <div className="flex flex-col gap-8 xl:flex-row xl:items-start">
        {open && (
          <div className="flex-1">
            <OpenVoting voting={open} percentOf={percentOf} />
          </div>
        )}
        {check && (
          <div className="flex flex-1 flex-col items-center gap-3">
            <p className="text-2xl font-semibold">Confirma tu presencia</p>
            <RoomQr
              assemblyId={assembly.id}
              current={check}
              onEnd={handleEnd}
              large
            />
          </div>
        )}
      </div>
    )
  } else if (shownResult?.result) {
    stage = <ResultBars voting={shownResult} />
  } else if (current) {
    stage = (
      <div className="flex flex-col gap-4">
        <p className="text-xl font-semibold text-primary">
          {`Punto ${current.position} en curso`}
        </p>
        <p className="text-5xl leading-tight font-semibold">{current.title}</p>
        {current.description && (
          <p className="text-2xl text-muted-foreground">
            {current.description}
          </p>
        )}
      </div>
    )
  } else {
    stage = (
      <p className="text-4xl leading-tight font-semibold">
        {STATUS_TEXT[assembly.status] ??
          (assembly.status === "IN_PROGRESS"
            ? "Asamblea en curso."
            : "La asamblea aún no ha iniciado.")}
      </p>
    )
  }

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col overflow-auto bg-background",
        "p-6 lg:p-10"
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold">{assemblyLabel(assembly)}</h1>
          <AssemblyStatusBadge status={assembly.status} />
          {clock && (
            <span className="text-2xl text-muted-foreground tabular-nums">
              {clock}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={toggle}>
            {full ? (
              <Shrink data-icon="inline-start" />
            ) : (
              <Expand data-icon="inline-start" />
            )}
            {full ? "Salir de pantalla completa" : "Pantalla completa"}
          </Button>
          <Link
            href={`/asambleas/${assembly.id}/conducir`}
            className={cn(
              "flex items-center gap-1 px-3 text-sm text-muted-foreground",
              "hover:text-foreground"
            )}
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Conducir
          </Link>
        </div>
      </header>
      <div
        className={cn(
          "mt-8 grid flex-1 gap-10",
          "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
        )}
      >
        <aside className="flex flex-col gap-10">
          {quorum.status !== "DRAFT" && quorum.status !== "CONVENED" && (
            <QuorumBlock quorum={quorum} />
          )}
          <AgendaBlock items={agenda.items} />
        </aside>
        <main
          className={cn(
            "flex flex-col justify-center rounded-2xl border border-border",
            "bg-card p-8"
          )}
        >
          {stage}
        </main>
      </div>
    </div>
  )
}
