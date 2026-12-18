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
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { MAJORITY_LABELS } from "@/models/agenda-model"
import {
  answerLabel,
  CANNOT_VOTE_TEXT,
  type PassVotingModel,
  type VoteAnswer,
} from "@/models/presence-model"
import { CheckCircle2, Loader2, Vote } from "lucide-react"
import { useState } from "react"

const YES_NO: VoteAnswer[] = [
  { choice: "YES", option: null },
  { choice: "NO", option: null },
  { choice: "ABSTAIN", option: null },
]

// D-034: the answers of the question, then Abstención.
const answersOf = (voting: PassVotingModel): VoteAnswer[] =>
  voting.options.length === 0
    ? YES_NO
    : [
        ...voting.options.map((_, index) => ({
          choice: "OPTION" as const,
          option: index,
        })),
        { choice: "ABSTAIN", option: null },
      ]

// F5-02 (D-044): what the phone says of a secret voting.
const SECRET = "Votación secreta: nadie verá qué votaste."
const SECRET_DONE = "Tu voto secreto quedó registrado."

interface Props {
  voting: PassVotingModel
  saving: boolean
  // Resolves true when the vote was recorded.
  onVote: (answer: VoteAnswer) => Promise<boolean>
}

/**
 * F3-09 (D-033): the open voting on the phone. One vote per person, for
 * all their units, and it cannot be changed: it asks before sending.
 * A multiple-choice question (D-034) lists its answers, one to pick.
 */
export function VoteCard({ voting, saving, onVote }: Props) {
  const [choice, setChoice] = useState<VoteAnswer | null>(null)
  const multiple = voting.options.length > 0
  const label = (answer: VoteAnswer) => answerLabel(voting.options, answer)

  const handleConfirm = async () => {
    if (!choice) return
    if (await onVote(choice)) setChoice(null)
  }

  const blocked = voting.cannotVote && voting.cannotVote !== "ALREADY_VOTED"
  // A secret ballot comes back without its answer.
  const votedSecret =
    voting.secret && voting.cannotVote === "ALREADY_VOTED" && !voting.choice
  return (
    <section
      aria-labelledby="vote-heading"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-primary/50",
        "bg-primary/5 p-3 text-sm"
      )}
    >
      <div className="flex flex-col gap-1">
        <h3
          id="vote-heading"
          className="flex items-center gap-2 font-semibold text-primary"
        >
          <Vote aria-hidden="true" className="size-4" />
          {`Votación · Punto ${voting.itemPosition}`}
        </h3>
        <p className="text-muted-foreground">{voting.itemTitle}</p>
        <p className="text-base font-medium">{voting.question}</p>
        <p className="text-xs text-muted-foreground">
          {multiple
            ? `Elige una opción · ${MAJORITY_LABELS[voting.majority]}`
            : MAJORITY_LABELS[voting.majority]}
        </p>
        {voting.secret && (
          <p className="text-xs font-medium text-primary">{SECRET}</p>
        )}
      </div>
      {votedSecret ? (
        <p className="flex items-center gap-2 font-medium text-primary">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {SECRET_DONE}
        </p>
      ) : voting.choice ? (
        <p className="flex items-center gap-2 font-medium text-primary">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {`Votaste: ${label({
            choice: voting.choice,
            option: voting.option,
          })}`}
        </p>
      ) : blocked ? (
        <p className="text-amber-800 dark:text-amber-300">
          {CANNOT_VOTE_TEXT[voting.cannotVote!]}
        </p>
      ) : (
        <div
          className={cn(
            "grid gap-2",
            multiple ? "grid-cols-1" : "grid-cols-3"
          )}
        >
          {answersOf(voting).map((answer) => (
            <Button
              key={`${answer.choice}-${answer.option}`}
              type="button"
              size="lg"
              variant={answer.choice === "YES" ? "default" : "outline"}
              className={cn(
                multiple && "h-auto min-h-10 whitespace-normal py-2"
              )}
              disabled={saving}
              onClick={() => setChoice(answer)}
            >
              {label(answer)}
            </Button>
          ))}
        </div>
      )}
      <AlertDialog
        open={choice !== null}
        onOpenChange={(next) => !next && setChoice(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {choice && `¿Votar «${label(choice)}»?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tu voto cuenta por todas tus unidades y las de tus poderes. Una
              vez enviado no se puede cambiar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} disabled={saving}>
              {saving && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Votar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
