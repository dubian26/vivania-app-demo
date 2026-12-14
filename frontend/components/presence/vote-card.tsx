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
import {
  MAJORITY_LABELS,
  VOTE_OPTION_LABELS,
  type VoteOption,
} from "@/models/agenda-model"
import { CANNOT_VOTE_TEXT, type PassVotingModel } from "@/models/presence-model"
import { CheckCircle2, Loader2, Vote } from "lucide-react"
import { useState } from "react"

const OPTIONS: VoteOption[] = ["YES", "NO", "ABSTAIN"]

interface Props {
  voting: PassVotingModel
  saving: boolean
  // Resolves true when the vote was recorded.
  onVote: (choice: VoteOption) => Promise<boolean>
}

/**
 * F3-09 (D-033): the open voting on the phone. One vote per person, for
 * all their units, and it cannot be changed: it asks before sending.
 */
export function VoteCard({ voting, saving, onVote }: Props) {
  const [choice, setChoice] = useState<VoteOption | null>(null)

  const handleConfirm = async () => {
    if (!choice) return
    if (await onVote(choice)) setChoice(null)
  }

  const blocked = voting.cannotVote && voting.cannotVote !== "ALREADY_VOTED"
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
          {MAJORITY_LABELS[voting.majority]}
        </p>
      </div>
      {voting.choice ? (
        <p className="flex items-center gap-2 font-medium text-primary">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {`Votaste: ${VOTE_OPTION_LABELS[voting.choice]}`}
        </p>
      ) : blocked ? (
        <p className="text-amber-800 dark:text-amber-300">
          {CANNOT_VOTE_TEXT[voting.cannotVote!]}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              size="lg"
              variant={option === "YES" ? "default" : "outline"}
              disabled={saving}
              onClick={() => setChoice(option)}
            >
              {VOTE_OPTION_LABELS[option]}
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
              {choice && `¿Votar «${VOTE_OPTION_LABELS[choice]}»?`}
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
