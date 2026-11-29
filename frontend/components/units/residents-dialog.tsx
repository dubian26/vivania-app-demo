"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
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

import {
  EMPTY_PERSON,
  isNamesRequiredError,
  isValidEmail,
  PersonFields,
  type PersonValue,
} from "@/components/common/person-fields"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import {
  RESIDENT_RELATION_LABELS,
  type ResidentRelation,
  type UnitModel,
  type UnitResidentModel,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { Loader2, Trash2, UserPlus } from "lucide-react"
import { useCallback, useEffect, useState, type FormEvent } from "react"

const RELATIONS = Object.keys(RESIDENT_RELATION_LABELS) as ResidentRelation[]

interface Props {
  open: boolean
  unit: UnitModel
  unitLabel: string
  onOpenChange: (open: boolean) => void
  onChanged: () => void
}

export function ResidentsDialog({ open, unit, unitLabel, onOpenChange, onChanged }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <ResidentsPanel unit={unit} unitLabel={unitLabel} onChanged={onChanged} />}
    </Dialog>
  )
}

interface PanelProps {
  unit: UnitModel
  unitLabel: string
  onChanged: () => void
}

// People linked to a unit. Linking someone new also grants them access to
// the condominium (Propietario or Residente role).
function ResidentsPanel({ unit, unitLabel, onChanged }: PanelProps) {
  const { showError, showMessage } = useAppContext()
  const { run } = useAsync()
  const [residents, setResidents] = useState<UnitResidentModel[] | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const [person, setPerson] = useState<PersonValue>(EMPTY_PERSON)
  const [relation, setRelation] = useState<ResidentRelation>("OWNER")
  const [startDate, setStartDate] = useState("")
  const [askNames, setAskNames] = useState(false)
  const [adding, setAdding] = useState(false)

  // Bumped after every change to reload the list.
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    let cancelled = false
    const loadResidents = async () => {
      const result = await run(createUnitRepo().listResidents(unit.id))
      if (!cancelled) setResidents(result ?? [])
    }
    void loadResidents()
    return () => {
      cancelled = true
    }
  }, [run, unit.id, version])

  const canAdd =
    isValidEmail(person.email) &&
    (!askNames || (person.firstName.trim().length >= 2 && person.lastName.trim().length >= 2))

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd || adding) return
    setAdding(true)
    try {
      const result = await createUnitRepo().addResident(unit.id, {
        email: person.email.trim(),
        relation,
        startDate: startDate || null,
        firstName: askNames ? person.firstName.trim() : undefined,
        lastName: askNames ? person.lastName.trim() : undefined,
      })
      if (!result) return
      showMessage(result.message)
      setPerson(EMPTY_PERSON)
      setStartDate("")
      setAskNames(false)
      reload()
      onChanged()
    } catch (error) {
      if (isNamesRequiredError(error)) setAskNames(true)
      else showError(error)
    } finally {
      setAdding(false)
    }
  }

  const handleRemove = async (resident: UnitResidentModel) => {
    setRemovingId(resident.id)
    const result = await run(createUnitRepo().removeResident(unit.id, resident.id))
    setRemovingId(null)
    if (!result) return
    showMessage(result.message)
    reload()
    onChanged()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Personas de la unidad {unitLabel}</DialogTitle>
        <DialogDescription>
          Propietarios, arrendatarios y residentes. Quien se vincule por primera
          vez obtiene acceso a la copropiedad.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleAdd} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
        <PersonFields
          idPrefix="resident"
          value={person}
          onChange={(value) => {
            setPerson(value)
            if (value.email !== person.email) setAskNames(false)
          }}
          askNames={askNames}
          disabled={adding}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="resident-relation">Relación con la unidad</Label>
          <Select value={relation} onValueChange={(value) => value && setRelation(value as ResidentRelation)}>
            <SelectTrigger id="resident-relation" className="w-full" disabled={adding}>
              <SelectValue>{RESIDENT_RELATION_LABELS[relation]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RELATIONS.map((item) => (
                <SelectItem key={item} value={item}>{RESIDENT_RELATION_LABELS[item]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="resident-start">Desde</Label>
          <Input
            id="resident-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            disabled={adding}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" className="w-full sm:w-auto" disabled={!canAdd || adding}>
            {adding ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <UserPlus data-icon="inline-start" />}
            {askNames ? "Invitar y vincular" : "Vincular persona"}
          </Button>
        </div>
      </form>

      <section aria-label="Personas vinculadas" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Vinculadas {residents && <span className="font-normal text-muted-foreground">({residents.length})</span>}
        </h3>
        {residents === null ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
          </div>
        ) : residents.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            Aún no hay personas vinculadas a esta unidad.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {residents.map((resident) => (
              <li key={resident.id} className="flex items-center gap-2 rounded-lg border border-border/70 bg-content p-2.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                    <span className="truncate">{resident.firstName} {resident.lastName}</span>
                    <Badge variant="secondary">{RESIDENT_RELATION_LABELS[resident.relation]}</Badge>
                    {!resident.userActive && <Badge variant="outline">Invitación pendiente</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {resident.email}
                    {resident.startDate && ` · desde ${resident.startDate.slice(0, 10)}`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Desvincular a ${resident.firstName} ${resident.lastName}`}
                  disabled={removingId === resident.id}
                  onClick={() => handleRemove(resident)}
                >
                  {removingId === resident.id ? <Loader2 className="animate-spin" /> : <Trash2 aria-hidden="true" />}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DialogContent>
  )
}
