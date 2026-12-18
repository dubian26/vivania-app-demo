"use client"

import { Loader2, Lightbulb, Plus, Undo2, Vote } from "lucide-react"

import { AuthButton } from "@/components/common/auth-button"
import { ProposalDialog } from "@/components/assemblies/proposal-dialog"
import { OUTCOME, outcomeOf } from "@/components/assemblies/voting-panel"
import { VotingQuestionDialog } from "@/components/assemblies/voting-question-dialog"
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { DetailedOnly } from "@/contexts/conduct-view"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { cn } from "@/lib/utils"
import type { AgendaModel } from "@/models/agenda-model"
import type { AssemblyStatus, AssemblyType } from "@/models/assembly-model"
import type { VotingModel } from "@/models/presence-model"
import type { ProposalModel } from "@/models/proposal-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { useState } from "react"

const PERMISSION = "/asambleas/conducir"

const HINT =
  "Lo que los asistentes proponen durante la sesión, normalmente en " +
  "«Proposiciones y varios». Queda en el acta con quien lo propuso."

interface Props {
  assemblyId: string
  assemblyType: AssemblyType
  status: AssemblyStatus
  agenda: AgendaModel
  votings: VotingModel[]
  proposals: ProposalModel[]
  quorumReached: boolean
}

/**
 * F5-03 (D-044): proposals (proposiciones y varios) of the session. The
 * moderator records them in the item being treated and may put each one
 * to a vote with a question of their own, or withdraw it before.
 */
export function ProposalsPanel({
  assemblyId,
  assemblyType,
  status,
  agenda,
  votings,
  proposals,
  quorumReached,
}: Props) {
  const { refresh } = useRouteTransition()
  const { showMessage } = useAppContext()
  const { run, loading } = useAsync()
  const [adding, setAdding] = useState(false)
  const [voting, setVoting] = useState<ProposalModel | null>(null)

  const current = agenda.items.find((item) => item.status === "IN_PROGRESS")
  const canAdd = status === "IN_PROGRESS" && current !== undefined
  const anyOpen = votings.some((v) => v.closedAt === null)
  if (!canAdd && proposals.length === 0) return null

  const withdraw = async (proposal: ProposalModel) => {
    const repo = createAssemblyRepo()
    const result = await run(repo.withdrawProposal(assemblyId, proposal.id))
    if (!result) return
    showMessage(result.message)
    refresh()
  }
  const itemLabel = current
    ? `Punto ${current.position} · ${current.title}`
    : ""

  return (
    <section
      aria-labelledby="proposals-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="proposals-heading"
          className={cn(
            "flex items-center gap-2 text-base font-semibold",
            "[&_svg]:size-4 [&_svg]:text-primary"
          )}
        >
          <Lightbulb aria-hidden="true" />
          Proposiciones
        </h2>
        {canAdd && (
          <AuthButton
            permissionPath={PERMISSION}
            variant="outline"
            size="lg"
            className="[&_svg]:size-5!"
            disabled={loading}
            onClick={() => setAdding(true)}
          >
            <Plus data-icon="inline-start" />
            Registrar proposición
          </AuthButton>
        )}
      </div>
      <DetailedOnly>
        <p className="text-xs text-muted-foreground">{HINT}</p>
      </DetailedOnly>

      {proposals.length > 0 && (
        <ol className="flex flex-col divide-y divide-border text-sm">
          {proposals.map((proposal) => {
            const decided = votings.filter((v) =>
              proposal.votingIds.includes(v.id)
            )
            const last = decided.at(-1)
            const outcome = last ? outcomeOf(last) : null
            const withdrawn = proposal.status === "WITHDRAWN"
            const here = proposal.itemId === current?.id
            const canVote =
              !withdrawn && here && canAdd && !anyOpen && quorumReached
            return (
              <li key={proposal.id} className="flex flex-col gap-1.5 py-2">
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2"
                  )}
                >
                  <span
                    className={cn(
                      "font-medium",
                      withdrawn && "text-muted-foreground line-through"
                    )}
                  >
                    {`${proposal.number}. ${proposal.title}`}
                  </span>
                  {withdrawn && (
                    <Badge variant="outline" className="text-muted-foreground">
                      Retirada
                    </Badge>
                  )}
                  {last && !last.closedAt && (
                    <Badge variant="outline">En votación</Badge>
                  )}
                  {outcome && (
                    <Badge
                      variant="outline"
                      className={OUTCOME[outcome].className}
                    >
                      {OUTCOME[outcome].label}
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {`De ${proposal.proposerName} · ` +
                    `Punto ${proposal.itemPosition}`}
                </span>
                {proposal.description && (
                  <DetailedOnly>
                    <span className="text-muted-foreground">
                      {proposal.description}
                    </span>
                  </DetailedOnly>
                )}
                {!withdrawn && here && canAdd && (
                  <div className="flex flex-wrap gap-2">
                    <AuthButton
                      permissionPath={PERMISSION}
                      variant="outline"
                      className="[&_svg]:size-4!"
                      disabled={loading || !canVote}
                      onClick={() => setVoting(proposal)}
                    >
                      <Vote data-icon="inline-start" />
                      {decided.length > 0 ? "Votar otra vez" : "Votar"}
                    </AuthButton>
                    {decided.length === 0 && (
                      <AuthButton
                        permissionPath={PERMISSION}
                        variant="ghost"
                        className="[&_svg]:size-4!"
                        disabled={loading}
                        onClick={() => withdraw(proposal)}
                      >
                        {loading ? (
                          <Loader2
                            className="animate-spin"
                            data-icon="inline-start"
                          />
                        ) : (
                          <Undo2 data-icon="inline-start" />
                        )}
                        Retirar
                      </AuthButton>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {current && (
        <>
          <ProposalDialog
            open={adding}
            assemblyId={assemblyId}
            itemLabel={itemLabel}
            onOpenChange={setAdding}
            onSaved={refresh}
          />
          <VotingQuestionDialog
            open={voting !== null}
            assemblyId={assemblyId}
            itemId={current.id}
            itemLabel={itemLabel}
            extraordinary={assemblyType === "EXTRAORDINARY"}
            qualifiedPercent={agenda.qualifiedMajorityPercent}
            proposal={voting}
            onOpenChange={(open) => !open && setVoting(null)}
            onOpened={refresh}
          />
        </>
      )}
    </section>
  )
}
