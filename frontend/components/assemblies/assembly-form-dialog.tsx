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
import { isFutureSchedule, toScheduleInputs } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_TYPE_LABELS,
  ASSEMBLY_TYPES,
  type AssemblyModel,
  type AssemblyType,
} from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"

const DESCRIPTION =
  "La asamblea queda en borrador: puedes ajustarla hasta convocarla. " +
  "La modalidad es presencial."
const TIME_HINT = "Hora de Colombia."
const PAST_ERROR = "La fecha y hora deben ser posteriores a este momento."
const TYPE_HINTS: Record<AssemblyType, string> = {
  ORDINARY:
    "Se reúne al menos una vez al año, dentro de los tres meses " +
    "siguientes al cierre del ejercicio (Ley 675, art. 39).",
  EXTRAORDINARY:
    "Se convoca cuando lo exigen necesidades imprevistas o urgentes de " +
    "la copropiedad.",
}

interface Props {
  open: boolean
  assembly?: AssemblyModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function AssemblyFormDialog({
  open,
  assembly,
  onOpenChange,
  onSaved,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <AssemblyForm
          key={assembly?.id ?? "create"}
          assembly={assembly ?? null}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  )
}

interface FormProps {
  assembly: AssemblyModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

function AssemblyForm({ assembly, onOpenChange, onSaved }: FormProps) {
  const isEdit = assembly !== null
  const initial = assembly
    ? toScheduleInputs(assembly.scheduledAt)
    : { date: "", time: "" }
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()

  const [type, setType] = useState<AssemblyType>(assembly?.type ?? "ORDINARY")
  const [date, setDate] = useState(initial.date)
  const [time, setTime] = useState(initial.time)
  const [location, setLocation] = useState(assembly?.location ?? "")

  const hasSchedule = date !== "" && time !== ""
  const isFuture = isFutureSchedule(date, time, new Date())
  const scheduleError = hasSchedule && !isFuture ? PAST_ERROR : null
  const trimmedLocation = location.trim()
  const isValid = isFuture && trimmedLocation.length >= 3
  const isDirty = assembly
    ? type !== assembly.type ||
      date !== initial.date ||
      time !== initial.time ||
      trimmedLocation !== assembly.location
    : true

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid || !isDirty) return

    const payload = { type, date, time, location: trimmedLocation }
    const repo = createAssemblyRepo()
    const result = await run(
      assembly
        ? repo.update({ id: assembly.id, ...payload })
        : repo.create(payload)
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
          <DialogTitle>
            {isEdit ? "Editar asamblea" : "Nueva asamblea"}
          </DialogTitle>
          <DialogDescription>{DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="assembly-type">Tipo</Label>
            <Select
              value={type}
              onValueChange={(value) => value && setType(value as AssemblyType)}
            >
              <SelectTrigger
                id="assembly-type"
                className="w-full"
                disabled={loading}
              >
                <SelectValue>{ASSEMBLY_TYPE_LABELS[type]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {ASSEMBLY_TYPES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {ASSEMBLY_TYPE_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{TYPE_HINTS[type]}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="assembly-date">Fecha</Label>
            <Input
              id="assembly-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={scheduleError ? true : undefined}
              aria-describedby="assembly-schedule-hint"
              disabled={loading}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="assembly-time">Hora</Label>
            <Input
              id="assembly-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-invalid={scheduleError ? true : undefined}
              aria-describedby="assembly-schedule-hint"
              disabled={loading}
              required
            />
          </div>
          <p
            id="assembly-schedule-hint"
            aria-live="polite"
            className={cn(
              "-mt-2 text-xs text-muted-foreground sm:col-span-2",
              scheduleError && "text-destructive"
            )}
          >
            {scheduleError ?? TIME_HINT}
          </p>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="assembly-location">Lugar</Label>
            <Input
              id="assembly-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Salón comunal"
              maxLength={150}
              autoComplete="off"
              disabled={loading}
              required
            />
          </div>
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
          <Button type="submit" disabled={loading || !isValid || !isDirty}>
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            {isEdit ? "Guardar cambios" : "Crear asamblea"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
