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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import {
  MAJORITY_TYPES,
  majorityLabel,
  type AgendaItemModel,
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

const DESCRIPTION =
  "Los puntos se tratan en el orden de la lista. Marca los que la " +
  "asamblea debe someter a votación."
const VOTE_HINT =
  "Cada propietario responde Sí, No o Abstención, o elige una de las " +
  "opciones. El resultado se calcula con la base de votación del " +
  "reglamento."
const MAJORITY_HINTS: Record<MajorityType, string> = {
  SIMPLE:
    "Más de la mitad de los votos presentes (Ley 675, art. 45). Para " +
    "decisiones corrientes.",
  QUALIFIED:
    "Para lo que exige la ley, como reformas al reglamento, cambios de " +
    "destinación o expensas extraordinarias (Ley 675, art. 46).",
}

interface Props {
  open: boolean
  assemblyId: string
  qualifiedPercent: number
  item?: AgendaItemModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function AgendaItemDialog({
  open,
  item,
  onOpenChange,
  ...rest
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <AgendaItemForm
          key={item?.id ?? "create"}
          item={item ?? null}
          onOpenChange={onOpenChange}
          {...rest}
        />
      )}
    </Dialog>
  )
}

type FormProps = Omit<Props, "open" | "item"> & {
  item: AgendaItemModel | null
}

function AgendaItemForm({
  assemblyId,
  qualifiedPercent,
  item,
  onOpenChange,
  onSaved,
}: FormProps) {
  const isEdit = item !== null
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()

  const [title, setTitle] = useState(item?.title ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [voted, setVoted] = useState(item?.vote != null)
  const [question, setQuestion] = useState(item?.vote?.question ?? "")
  const [majority, setMajority] = useState<MajorityType>(
    item?.vote?.majority ?? "SIMPLE"
  )
  const [options, setOptions] = useState<string[]>(item?.vote?.options ?? [])
  const [secret, setSecret] = useState(item?.vote?.secret ?? false)

  const trimmedTitle = title.trim()
  const trimmedQuestion = question.trim()
  const isValid =
    trimmedTitle.length >= 3 &&
    (!voted ||
      (trimmedQuestion.length >= 5 && answersError(options) === null))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid) return

    const payload = {
      title: trimmedTitle,
      description: description.trim() || null,
      vote: voted
        ? {
            question: trimmedQuestion,
            majority,
            options: options.map((option) => option.trim()),
            secret,
          }
        : null,
    }
    const repo = createAssemblyRepo()
    const result = await run(
      item
        ? repo.updateAgendaItem(assemblyId, item.id, payload)
        : repo.createAgendaItem(assemblyId, payload)
    )
    if (!result) return

    showMessage(result.message)
    onOpenChange(false)
    onSaved()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar punto" : "Nuevo punto"}</DialogTitle>
          <DialogDescription>{DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="agenda-title">Título</Label>
          <Input
            id="agenda-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Aprobación de los estados financieros"
            maxLength={200}
            autoComplete="off"
            disabled={loading}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="agenda-description">Descripción (opcional)</Label>
          <Textarea
            id="agenda-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={2}
            disabled={loading}
          />
        </div>

        <div className="flex items-start gap-3">
          <Checkbox
            id="agenda-voted"
            checked={voted}
            onCheckedChange={(checked) => setVoted(checked === true)}
            disabled={loading}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="agenda-voted">Se somete a votación</Label>
            <p className="text-xs text-muted-foreground">{VOTE_HINT}</p>
          </div>
        </div>

        {voted && (
          <div className="grid gap-4 rounded-xl border border-border p-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="agenda-question">Pregunta</Label>
              <Input
                id="agenda-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="¿Aprueba los estados financieros de 2026?"
                maxLength={300}
                autoComplete="off"
                disabled={loading}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="agenda-majority">Mayoría requerida</Label>
              <Select
                value={majority}
                onValueChange={(value) =>
                  value && setMajority(value as MajorityType)
                }
              >
                <SelectTrigger
                  id="agenda-majority"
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
              <p className="text-xs text-muted-foreground">
                {MAJORITY_HINTS[majority]}
              </p>
            </div>
            <VoteAnswersField
              idPrefix="agenda"
              options={options}
              disabled={loading}
              onChange={setOptions}
            />
            <SecretVoteField
              idPrefix="agenda"
              secret={secret}
              disabled={loading}
              onChange={setSecret}
            />
          </div>
        )}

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
            {isEdit ? "Guardar cambios" : "Agregar punto"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
