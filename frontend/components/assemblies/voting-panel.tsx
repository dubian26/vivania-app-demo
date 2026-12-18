"use client"

import {
  CircleCheck,
  CircleStop,
  Info,
  Loader2,
  Lock,
  Plus,
  TriangleAlert,
  Vote,
} from "lucide-react"

import { AuthButton } from "@/components/common/auth-button"
import { VotingQuestionDialog } from "@/components/assemblies/voting-question-dialog"
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { useConductView } from "@/contexts/conduct-view"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { cn } from "@/lib/utils"
import { majorityLabel, type AgendaModel } from "@/models/agenda-model"
import type { AssemblyStatus, AssemblyType } from "@/models/assembly-model"
import type { VotingBasis } from "@/models/condominium-model"
import type { VotingModel } from "@/models/presence-model"
import type { ProposalModel } from "@/models/proposal-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { useState } from "react"

const PERMISSION = "/asambleas/conducir"

const NO_QUORUM =
  "Sin quórum no se abren votaciones (art. 45). Espera a que lleguen más " +
  "asistentes o registra los regresos en la mesa."

const NO_QUORUM_SHORT = "Sin quórum"

// Shown on «Terminar punto» while a voting is open (D-033).
const CLOSE_FIRST = "Cierra la votación primero"

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

// Coefficient points read as %, units as a count (rules: votingBasis).
export const weightText = (value: number, basis: VotingBasis) =>
  basis === "UNIT"
    ? count(value, "unidad", "unidades")
    : `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`

export function resultText(voting: VotingModel) {
  const r = voting.result
  if (!r) return ""
  const w = (value: number) => weightText(value, voting.basis)
  const base =
    voting.majority === "QUALIFIED"
      ? `se requería al menos ${w(r.required)} del total`
      : `se requería más de ${w(r.required)} (mitad de ${w(r.base)} ` +
        "presente)"
  // D-034: each answer of a multiple-choice question, in order.
  const totals =
    voting.options.length > 0
      ? voting.options.map((option, i) => `${option} ${w(r.options[i] ?? 0)}`)
      : [`Sí ${w(r.yes)}`, `No ${w(r.no)}`]
  const outcome = r.noQuorum
    ? " Se cerró sin quórum: no tiene efecto."
    : voting.options.length > 0
      ? r.winner !== null
        ? ` Ganó «${voting.options[r.winner]}».`
        : " Ninguna opción alcanzó la mayoría."
      : ""
  return (
    `${[...totals, `Abstención ${w(r.abstain)}`].join(" · ")}; ` +
    `${base}. ${count(r.voters, "persona votó", "personas votaron")}.` +
    outcome
  )
}

// Why a voting was not approved: what «Sí» (or the winning answer)
// needed.
export function rejectionReason(voting: VotingModel) {
  const r = voting.result
  if (!r || r.noQuorum || r.approved) return null
  const w = (value: number) => weightText(value, voting.basis)
  const qualified = voting.majority === "QUALIFIED"
  // Short on purpose (Dubian): the totals are already beside it.
  const needed = qualified
    ? `al menos ${w(r.required)}`
    : `más de ${w(r.required)}`
  const who = voting.options.length === 0 ? "«Sí»" : "La respuesta ganadora"
  return `${who} necesitaba ${needed}.`
}

// Keeps "45 %" on one line.
export const keepPercent = (text: string) => text.replaceAll(" %", "\u00a0%")

// D-037: the totals alone, for the simple view.
export function resultFigures(voting: VotingModel) {
  const r = voting.result
  if (!r) return []
  const w = (value: number) => weightText(value, voting.basis)
  const answers =
    voting.options.length > 0
      ? voting.options.map((option, i) => ({
          label: option,
          value: w(r.options[i] ?? 0),
        }))
      : [
          { label: "Sí", value: w(r.yes) },
          { label: "No", value: w(r.no) },
        ]
  return [...answers, { label: "Abstención", value: w(r.abstain) }]
}

export type Outcome = "APPROVED" | "REJECTED" | "NO_DECISION" | "NO_QUORUM"

export const OUTCOME: Record<Outcome, { label: string; className: string }> = {
  APPROVED: {
    label: "Aprobado",
    className: "border-primary/40 bg-primary/10 text-primary",
  },
  REJECTED: {
    label: "No aprobado",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  NO_DECISION: {
    label: "Sin decisión",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  NO_QUORUM: {
    label: "Sin quórum",
    className: cn(
      "border-amber-500/40 bg-amber-500/10 text-amber-800",
      "dark:text-amber-300"
    ),
  },
}

export const outcomeOf = (voting: VotingModel): Outcome | null => {
  const r = voting.result
  if (!r) return null
  if (r.noQuorum) return "NO_QUORUM"
  if (r.approved) return "APPROVED"
  return voting.options.length > 0 ? "NO_DECISION" : "REJECTED"
}

// F5-02 (D-044): a secret voting keeps who voted, never what.
function SecretBadge() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      <Lock aria-hidden="true" data-icon="inline-start" />
      Secreta
    </Badge>
  )
}

// F5-03 (D-044): which question a closed voting answered.
const questionText = (voting: VotingModel, proposals: ProposalModel[]) => {
  const proposal = proposals.find((p) => p.id === voting.proposalId)
  if (proposal) return `${voting.question} (proposición ${proposal.number})`
  return voting.planned
    ? voting.question
    : `${voting.question} (pregunta nueva)`
}

function ResultBadge({ outcome }: { outcome: Outcome }) {
  return (
    <Badge variant="outline" className={OUTCOME[outcome].className}>
      {OUTCOME[outcome].label}
    </Badge>
  )
}

interface Props {
  assemblyId: string
  assemblyType: AssemblyType
  status: AssemblyStatus
  agenda: AgendaModel
  votings: VotingModel[]
  quorumReached: boolean
  // F5-03: to name the proposal a voting decided.
  proposals?: ProposalModel[]
}

/**
 * F3-09/F3-10 (D-033): votes of the agenda items. An item may hold several:
 * its prepared question (once) and new ones the moderator writes. Opening
 * one launches a presence check (D-005); while open only the participation
 * shows, the totals appear when it closes.
 */
export function VotingPanel({
  assemblyId,
  assemblyType,
  status,
  agenda,
  votings,
  quorumReached,
  proposals = [],
}: Props) {
  const { refresh } = useRouteTransition()
  const { showMessage } = useAppContext()
  const { run, loading } = useAsync()
  const { simple } = useConductView()
  const [asking, setAsking] = useState(false)

  const current = agenda.items.find((item) => item.status === "IN_PROGRESS")
  const open = votings.find((voting) => voting.closedAt === null)
  const canOpen = status === "IN_PROGRESS" && !open && current !== undefined
  const plannedHeld = votings.some(
    (voting) => voting.itemId === current?.id && voting.planned
  )
  const planned = canOpen && !plannedHeld ? current?.vote : null
  const closed = votings.filter((voting) => voting.closedAt !== null)

  if (!canOpen && !open && closed.length === 0) return null

  const act = async (work: Promise<{ message: string } | undefined>) => {
    const result = await run(work)
    if (!result) return
    showMessage(result.message)
    refresh()
  }
  const repo = () => createAssemblyRepo()
  const spinner = <Loader2 className="animate-spin" data-icon="inline-start" />
  // The item ends here too once its votings are closed (D-033).
  const finishButton = (itemId: string, blocked: boolean) => (
    <AuthButton
      permissionPath={PERMISSION}
      variant={!blocked && !planned ? "default" : "outline"}
      size="lg"
      className="[&_svg]:size-5!"
      disabled={loading || blocked}
      description={blocked ? CLOSE_FIRST : undefined}
      onClick={() => act(repo().finishAgendaItem(assemblyId, itemId))}
    >
      <CircleCheck data-icon="inline-start" />
      Terminar punto
    </AuthButton>
  )

  return (
    <section
      aria-labelledby="voting-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <h2
        id="voting-heading"
        className={cn(
          "flex items-center gap-2 text-base font-semibold",
          "[&_svg]:size-4 [&_svg]:text-primary"
        )}
      >
        <Vote aria-hidden="true" />
        Votaciones
      </h2>

      {canOpen && current && (
        <div className="flex flex-col gap-3 rounded-lg border p-3 text-sm">
          <p className="font-medium">
            {`Punto ${current.position} · ${current.title}`}
          </p>
          {planned && (
            <div className="flex flex-col gap-1">
              <p>{planned.question}</p>
              {planned.options && planned.options.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {`Opciones: ${planned.options.join(" · ")}`}
                </p>
              )}
              {simple && (
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="text-muted-foreground">
                    {majorityLabel(
                      planned.majority,
                      agenda.qualifiedMajorityPercent
                    )}
                  </Badge>
                  {planned.secret && <SecretBadge />}
                </div>
              )}
              {!simple && (
                <p className="text-xs text-muted-foreground">
                  {`Pregunta preparada${
                    planned.secret ? " y secreta" : ""
                  } · ${majorityLabel(
                    planned.majority,
                    agenda.qualifiedMajorityPercent
                  )}. Al abrirla se lanza una verificación de presencia: ` +
                    "vota quien confirme."}
                </p>
              )}
            </div>
          )}
          {!planned && !simple && (
            <p className="text-xs text-muted-foreground">
              {plannedHeld
                ? "La pregunta preparada ya se votó. Si hay otra decisión, " +
                  "escribe una pregunta nueva."
                : "Si hay que decidir algo en este punto, escribe la " +
                  "pregunta."}
            </p>
          )}
          {!quorumReached && (
            <p
              className={cn(
                "flex items-center gap-1.5 text-amber-800",
                "dark:text-amber-300"
              )}
            >
              {simple && (
                <TriangleAlert aria-hidden="true" className="size-4" />
              )}
              {simple ? NO_QUORUM_SHORT : NO_QUORUM}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {planned && (
              <AuthButton
                permissionPath={PERMISSION}
                size="lg"
                className="[&_svg]:size-5!"
                disabled={loading || !quorumReached}
                onClick={() => act(repo().openVoting(assemblyId, current.id))}
              >
                {loading ? spinner : <Vote data-icon="inline-start" />}
                Abrir votación
              </AuthButton>
            )}
            <AuthButton
              permissionPath={PERMISSION}
              variant="outline"
              size="lg"
              className="[&_svg]:size-5!"
              disabled={loading || !quorumReached}
              onClick={() => setAsking(true)}
            >
              <Plus data-icon="inline-start" />
              Nueva pregunta
            </AuthButton>
            {finishButton(current.id, false)}
          </div>
          <VotingQuestionDialog
            open={asking}
            assemblyId={assemblyId}
            itemId={current.id}
            itemLabel={`Punto ${current.position} · ${current.title}`}
            extraordinary={assemblyType === "EXTRAORDINARY"}
            qualifiedPercent={agenda.qualifiedMajorityPercent}
            onOpenChange={setAsking}
            onOpened={refresh}
          />
        </div>
      )}

      {open && (
        <div
          className={cn(
            "flex flex-col gap-2 rounded-lg border border-primary/50",
            "bg-primary/5 p-3 text-sm"
          )}
        >
          <p className="font-medium">
            {`Votación abierta · Punto ${open.itemPosition}: ${open.question}`}
          </p>
          {open.secret && (
            <div>
              <SecretBadge />
            </div>
          )}
          {simple ? (
            <p
              aria-live="polite"
              className="flex items-center gap-2 text-muted-foreground"
            >
              <Vote aria-hidden="true" className="size-5 text-primary" />
              <span
                className={cn(
                  "text-2xl font-semibold text-foreground tabular-nums"
                )}
              >
                {open.voters}
              </span>
              {open.voters === 1 ? "votó" : "votaron"}
            </p>
          ) : (
            <p className="text-muted-foreground" aria-live="polite">
              {`${count(open.voters, "persona votó", "personas votaron")}. ` +
                "Los totales se muestran al cerrar."}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <AuthButton
              permissionPath={PERMISSION}
              size="lg"
              className="[&_svg]:size-5!"
              disabled={loading}
              onClick={() => act(repo().closeVoting(assemblyId, open.itemId))}
            >
              {loading ? spinner : <CircleStop data-icon="inline-start" />}
              Cerrar votación
            </AuthButton>
            {current?.id === open.itemId && finishButton(open.itemId, true)}
          </div>
        </div>
      )}

      {closed.length > 0 && (
        <ol className="flex flex-col divide-y divide-border text-sm">
          {closed.map((voting) => (
            <li key={voting.id} className="flex flex-col gap-1 py-2">
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2"
                )}
              >
                <span className="font-medium">
                  {`Punto ${voting.itemPosition} · ${voting.itemTitle}`}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {voting.secret && <SecretBadge />}
                  {outcomeOf(voting) && (
                    <ResultBadge outcome={outcomeOf(voting)!} />
                  )}
                </span>
              </div>
              <span className="text-muted-foreground">
                {questionText(voting, proposals)}
              </span>
              {simple ? (
                <ResultFigures voting={voting} />
              ) : (
                <span className="text-xs text-muted-foreground">
                  {resultText(voting)}
                </span>
              )}
              {rejectionReason(voting) && (
                <span
                  className={cn(
                    "flex items-start gap-1.5 text-xs text-destructive"
                  )}
                >
                  <Info
                    aria-hidden="true"
                    className="mt-px size-3.5 shrink-0"
                  />
                  {keepPercent(rejectionReason(voting)!)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function ResultFigures({ voting }: { voting: VotingModel }) {
  return (
    <ul className="flex flex-wrap gap-1.5 text-xs">
      {resultFigures(voting).map((figure) => (
        <li
          key={figure.label}
          className={cn(
            "rounded-full bg-muted px-2 py-0.5 text-muted-foreground",
            "tabular-nums"
          )}
        >
          {`${figure.label} `}
          <span className="text-foreground">{figure.value}</span>
        </li>
      ))}
    </ul>
  )
}
