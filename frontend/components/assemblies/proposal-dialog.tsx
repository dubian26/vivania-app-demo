"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"

const DESCRIPTION =
  "Anota lo que alguien propuso en la sala. Queda en el acta y puedes " +
  "someterlo a votación."

interface Props {
  open: boolean
  assemblyId: string
  itemLabel: string
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

/** F5-03 (D-044): records a proposal raised in the room. */
export function ProposalDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <ProposalForm onOpenChange={onOpenChange} {...rest} />}
    </Dialog>
  )
}

function ProposalForm({
  assemblyId,
  itemLabel,
  onOpenChange,
  onSaved,
}: Omit<Props, "open">) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [proposer, setProposer] = useState("")

  const isValid = title.trim().length >= 3 && proposer.trim().length >= 3

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid) return
    const result = await run(
      createAssemblyRepo().createProposal(assemblyId, {
        title: title.trim(),
        description: description.trim() || null,
        proposerName: proposer.trim(),
      })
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
          <DialogTitle>Registrar proposición</DialogTitle>
          <DialogDescription>
            {`${itemLabel}. ${DESCRIPTION}`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="proposal-title">Proposición</Label>
          <Input
            id="proposal-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Instalar cámaras en el parqueadero"
            maxLength={200}
            autoComplete="off"
            disabled={loading}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="proposal-proposer">Propuesta por</Label>
          <Input
            id="proposal-proposer"
            value={proposer}
            onChange={(e) => setProposer(e.target.value)}
            placeholder="Nombre y unidad"
            maxLength={120}
            autoComplete="off"
            disabled={loading}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="proposal-description">Detalle (opcional)</Label>
          <Textarea
            id="proposal-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={2}
            disabled={loading}
          />
        </div>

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
            Registrar
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
