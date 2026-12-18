"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { cn } from "@/lib/utils"
import {
  MAJORITY_TYPES,
  majorityLabel,
  type MajorityType,
} from "@/models/agenda-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"
import {
  answersError,
  VoteAnswersField,
} from "@/components/assemblies/vote-answers-field"
import { SecretVoteField } from "@/components/assemblies/secret-vote-field"
import type { ProposalModel } from "@/models/proposal-model"

const DESCRIPTION =
  "Somete a votación una decisión que surgió en la discusión del punto. " +
  "Al abrirla se lanza una verificación de presencia: vota quien confirme."

// Ley 675, art. 39: an extraordinary assembly only decides what the
// convocation announced.
const EXTRAORDINARY =
  "Asamblea extraordinaria: solo se pueden decidir los temas incluidos en " +
  "la convocatoria (Ley 675, art. 39)."

// F5-03 (D-044): the moderator words the question of a proposal.
const PROPOSAL_DESCRIPTION =
  "Escribe la pregunta con la que se vota la proposición. Al abrirla se " +
  "lanza una verificación de presencia: vota quien confirme."

const proposalQuestion = (title: string) => {
  const text = title.trim().replace(/[.?¿]+$/u, "")
  const first = text.charAt(0).toLocaleLowerCase("es")
  return `¿Aprueba ${first}${text.slice(1)}?`.slice(0, 300)
}

interface Props {
  open: boolean
  assemblyId: string
  itemId: string
  itemLabel: string
  extraordinary: boolean
  qualifiedPercent: number
  // F5-03: the proposal put to the vote, if any.
  proposal?: ProposalModel | null
  onOpenChange: (open: boolean) => void
  onOpened: () => void
}

/** D-033: a question the moderator writes during the item (live). */
export function VotingQuestionDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <QuestionForm onOpenChange={onOpenChange} {...rest} />}
    </Dialog>
  )
}

function QuestionForm({
  assemblyId,
  itemId,
  itemLabel,
  extraordinary,
  qualifiedPercent,
  proposal,
  onOpenChange,
  onOpened,
}: Omit<Props, "open">) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [question, setQuestion] = useState(
    proposal ? proposalQuestion(proposal.title) : ""
  )
  const [majority, setMajority] = useState<MajorityType>("SIMPLE")
  const [options, setOptions] = useState<string[]>([])
  const [secret, setSecret] = useState(false)

  const trimmed = question.trim()
  const isValid = trimmed.length >= 5 && answersError(options) === null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid) return
    const result = await run(
      createAssemblyRepo().openVoting(assemblyId, itemId, {
        question: trimmed,
        majority,
        ...(options.length > 0 && {
          options: options.map((option) => option.trim()),
        }),
        ...(secret && { secret }),
        ...(proposal && { proposalId: proposal.id }),
      })
    )
    if (!result) return
    showMessage(result.message)
    onOpenChange(false)
    onOpened()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle>
            {proposal
              ? `Votar la proposición ${proposal.number}`
              : "Nueva pregunta"}
          </DialogTitle>
          <DialogDescription>
            {proposal
              ? `«${proposal.title}». ${PROPOSAL_DESCRIPTION}`
              : `${itemLabel}. ${DESCRIPTION}`}
          </DialogDescription>
        </DialogHeader>

        {extraordinary && (
          <p
            className={cn(
              "rounded-lg border border-amber-500/40 bg-amber-500/10 p-2",
              "text-sm text-amber-800 dark:text-amber-300"
            )}
          >
            {EXTRAORDINARY}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="voting-question">Pregunta</Label>
          <Input
            id="voting-question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="¿Se aprueba contratar la auditoría externa?"
            maxLength={300}
            autoComplete="off"
            disabled={loading}
            required
          />
        </div>
        <VoteAnswersField
          idPrefix="voting"
          options={options}
          disabled={loading}
          onChange={setOptions}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="voting-majority">Mayoría requerida</Label>
          <Select
            value={majority}
            onValueChange={(value) =>
              value && setMajority(value as MajorityType)
            }
          >
            <SelectTrigger
              id="voting-majority"
              className="w-full"
              disabled={loading}
            >
              <SelectValue>
                {majorityLabel(majority, qualifiedPercent)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MAJORITY_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {majorityLabel(value, qualifiedPercent)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <SecretVoteField
          idPrefix="voting"
          secret={secret}
          disabled={loading}
          onChange={setSecret}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={loading || !isValid}>
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            Abrir votación
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
