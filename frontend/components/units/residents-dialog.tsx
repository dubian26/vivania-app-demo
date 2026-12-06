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
  RESIDENT_RELATIONS,
  type ResidentRelation,
  type UnitModel,
  type UnitResidentModel,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { CalendarX2, History, Loader2, UserPlus } from "lucide-react"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { isCurrentLink, todayIso } from "@/lib/date-utility"
import { cn } from "@/lib/utils"

interface Props {
  open: boolean
  unit: UnitModel
  unitLabel: string
  onOpenChange: (open: boolean) => void
  onChanged: () => void
}

export function ResidentsDialog({
  open,
  unit,
  unitLabel,
  onOpenChange,
  onChanged,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ResidentsPanel
          unit={unit}
          unitLabel={unitLabel}
          onChanged={onChanged}
        />
      )}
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
  const [endingId, setEndingId] = useState<string | null>(null)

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
      const unitRepo = createUnitRepo()
      const result = await run(unitRepo.listResidents(unit.id))
      if (!cancelled) setResidents(result ?? [])
    }
    void loadResidents()
    return () => {
      cancelled = true
    }
  }, [run, unit.id, version])

  const canAdd =
    isValidEmail(person.email) &&
    (!askNames ||
      (person.firstName.trim().length >= 2 &&
        person.lastName.trim().length >= 2))

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd || adding) return
    setAdding(true)
    try {
      const unitRepo = createUnitRepo()
      const result = await unitRepo.addResident(unit.id, {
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

  const handleEnd = async (resident: UnitResidentModel, endDate: string) => {
    setEndingId(resident.id)
    const unitRepo = createUnitRepo()
    const result = await run(
      unitRepo.endResident(unit.id, resident.id, { endDate })
    )
    setEndingId(null)
    if (!result) return false
    showMessage(result.message)
    reload()
    onChanged()
    return true
  }

  // Ended links stay as the unit's history (F1-08); the list shows them
  // apart, most recent first.
  const today = todayIso()
  const current = (residents ?? []).filter((r) =>
    isCurrentLink(r.endDate, today)
  )
  const ended = (residents ?? []).filter(
    (r) => !isCurrentLink(r.endDate, today)
  )
  const history = ended.sort(compareByEndDesc)

  return (
    <DialogContent
      className={cn(
        "max-h-[calc(100dvh-2rem)] overflow-y-auto",
        "sm:max-w-2xl"
      )}
    >
      <DialogHeader>
        <DialogTitle>Personas de la unidad {unitLabel}</DialogTitle>
        <DialogDescription>
          Propietarios, arrendatarios y residentes. Quien se vincule por primera
          vez obtiene acceso a la copropiedad. Al finalizar una relación queda
          en el historial.
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={handleAdd}
        className={cn(
          "grid gap-3 rounded-lg border border-border p-3",
          "sm:grid-cols-2"
        )}
      >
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
          <Select
            value={relation}
            onValueChange={(value) =>
              value && setRelation(value as ResidentRelation)
            }
          >
            <SelectTrigger
              id="resident-relation"
              className="w-full"
              disabled={adding}
            >
              <SelectValue>{RESIDENT_RELATION_LABELS[relation]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RESIDENT_RELATIONS.map((item) => (
                <SelectItem key={item} value={item}>
                  {RESIDENT_RELATION_LABELS[item]}
                </SelectItem>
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
          <Button
            type="submit"
            className="w-full sm:w-auto"
            disabled={!canAdd || adding}
          >
            {adding ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <UserPlus data-icon="inline-start" />
            )}
            {askNames ? "Invitar y vincular" : "Vincular persona"}
          </Button>
        </div>
      </form>

      <section aria-label="Personas vinculadas" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Vinculadas{" "}
          {residents && (
            <span className="font-normal text-muted-foreground">
              ({current.length})
            </span>
          )}
        </h3>
        {residents === null ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
          </div>
        ) : current.length === 0 ? (
          <p
            className={cn(
              "rounded-lg border border-dashed border-border p-4",
              "text-center text-sm text-muted-foreground"
            )}
          >
            Aún no hay personas vinculadas a esta unidad.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {current.map((resident) => (
              <ResidentItem
                key={resident.id}
                resident={resident}
                today={today}
                ending={endingId === resident.id}
                onEnd={handleEnd}
              />
            ))}
          </ul>
        )}
      </section>

      {history.length > 0 && (
        <section aria-label="Historial" className="flex flex-col gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <History className="size-4" aria-hidden="true" />
            Historial{" "}
            <span className="font-normal text-muted-foreground">
              ({history.length})
            </span>
          </h3>
          <ul className="flex flex-col gap-2">
            {history.map((resident) => (
              <HistoryItem key={resident.id} resident={resident} />
            ))}
          </ul>
        </section>
      )}
    </DialogContent>
  )
}

const END_HINT =
  "La relación queda en el historial. Si la fecha es futura, sigue " +
  "vigente hasta ese día."

function compareByEndDesc(a: UnitResidentModel, b: UnitResidentModel) {
  const aEnd = a.endDate ?? ""
  const bEnd = b.endDate ?? ""
  return bEnd.localeCompare(aEnd)
}

function fullNameOf(resident: UnitResidentModel) {
  return `${resident.firstName} ${resident.lastName}`
}

interface ResidentItemProps {
  resident: UnitResidentModel
  today: string
  ending: boolean
  onEnd: (resident: UnitResidentModel, endDate: string) => Promise<boolean>
}

function ResidentItem({ resident, today, ending, onEnd }: ResidentItemProps) {
  const [confirming, setConfirming] = useState(false)
  const [endDate, setEndDate] = useState(today)
  const fullName = fullNameOf(resident)
  const since = resident.startDate?.slice(0, 10)
  const until = resident.endDate?.slice(0, 10)
  const minEnd = since ?? undefined
  const dateId = `resident-end-${resident.id}`

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault()
    if (!endDate || ending) return
    const done = await onEnd(resident, endDate)
    if (done) setConfirming(false)
  }

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-lg border",
        "border-border/70 bg-content p-2.5"
      )}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "flex flex-wrap items-center gap-x-2 gap-y-1",
              "text-sm font-medium"
            )}
          >
            <span className="truncate">{fullName}</span>
            <Badge variant="secondary">
              {RESIDENT_RELATION_LABELS[resident.relation]}
            </Badge>
            {!resident.userActive && (
              <Badge variant="outline">Invitación pendiente</Badge>
            )}
            {until && <Badge variant="outline">Hasta {until}</Badge>}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {resident.email}
            {since && ` · desde ${since}`}
          </p>
        </div>
        {!confirming && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-destructive hover:text-destructive"
            aria-label={`Finalizar la relación de ${fullName}`}
            title="Finalizar relación"
            onClick={() => setConfirming(true)}
          >
            <CalendarX2 aria-hidden="true" />
          </Button>
        )}
      </div>
      {confirming && (
        <form
          onSubmit={handleConfirm}
          className={cn(
            "flex flex-col gap-2 border-t border-border/70 pt-2",
            "sm:flex-row sm:items-end"
          )}
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor={dateId}>Fecha de fin</Label>
            <Input
              id={dateId}
              type="date"
              value={endDate}
              min={minEnd}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={ending}
              required
            />
            <p className="text-xs text-muted-foreground">{END_HINT}</p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={ending}
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              disabled={!endDate || ending}
            >
              {ending && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Finalizar
            </Button>
          </div>
        </form>
      )}
    </li>
  )
}

function HistoryItem({ resident }: { resident: UnitResidentModel }) {
  const fullName = fullNameOf(resident)
  const since = resident.startDate?.slice(0, 10)
  const until = resident.endDate?.slice(0, 10)
  const period = since ? `${since} a ${until}` : `hasta ${until}`

  return (
    <li
      className={cn(
        "flex flex-col gap-0.5 rounded-lg border border-dashed",
        "border-border/70 p-2.5 text-muted-foreground"
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="truncate font-medium">{fullName}</span>
        <Badge variant="outline">
          {RESIDENT_RELATION_LABELS[resident.relation]}
        </Badge>
      </p>
      <p className="truncate text-xs">
        {resident.email} · {period}
      </p>
    </li>
  )
}
