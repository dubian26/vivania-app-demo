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
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { suggestCoefficient } from "@/lib/coefficients"
import {
  COEFFICIENT_TOLERANCE,
  countDecimals,
  formatArea,
  formatCoefficient,
  parseDecimal,
  toDecimalInput,
} from "@/lib/number-format"
import { cn } from "@/lib/utils"
import {
  UNIT_TYPE_LABELS,
  UNIT_TYPES,
  type UnitModel,
  type UnitType,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { Loader2, Sparkles } from "lucide-react"
import { useState, type FormEvent } from "react"

const COEFFICIENT_HINT =
  "Hasta 6 decimales. Si aún no lo conoces, deja 0 y al terminar de " +
  "registrar las unidades usa «Recalcular por área» en el resumen."
const SUGGEST_TITLE = "Calcular el coeficiente según el área privada"
const SUGGEST_NEEDS_AREA =
  "Ingresa el área privada para sugerir el coeficiente."
const RECALCULATE_TIP =
  "Déjala en 0 % por ahora y, cuando registres todas las unidades, usa " +
  "«Recalcular por área» en el resumen para repartir el 100 %."

interface Suggestion {
  totalArea: number
  available: number
  value: number
}

// Text under the coefficient input after a suggestion was applied.
function suggestionHint(suggestion: Suggestion, area: number) {
  const areaLabel = formatArea(area)
  const totalLabel = formatArea(suggestion.totalArea)
  const base = `Sugerido por área: ${areaLabel} de ${totalLabel} activos.`
  const exceeds =
    suggestion.value > suggestion.available + COEFFICIENT_TOLERANCE
  if (!exceeds) return { text: base, warning: false }

  const available = formatCoefficient(suggestion.available)
  const text = `${base} Supera el ${available} disponible. ${RECALCULATE_TIP}`
  return { text, warning: true }
}

interface Props {
  open: boolean
  unit?: UnitModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function UnitFormDialog({ open, unit, onOpenChange, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <UnitForm
          key={unit?.id ?? "create"}
          unit={unit ?? null}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  )
}

interface FormProps {
  unit: UnitModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

function UnitForm({ unit, onOpenChange, onSaved }: FormProps) {
  const isEdit = unit !== null
  const { run, loading } = useAsync()
  const { run: runSuggest, loading: suggesting } = useAsync()
  const { showMessage } = useAppContext()
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)

  const [type, setType] = useState<UnitType>(unit?.type ?? "APARTMENT")
  const [tower, setTower] = useState(unit?.tower ?? "")
  const [number, setNumber] = useState(unit?.number ?? "")
  const [area, setArea] = useState(toDecimalInput(unit?.area))
  const [coefficient, setCoefficient] = useState(
    toDecimalInput(unit?.coefficient)
  )
  const [active, setActive] = useState(unit?.active ?? true)

  const areaValue = parseDecimal(area)
  const coefficientValue = parseDecimal(coefficient)
  const areaError =
    area.trim() !== "" &&
    (areaValue === null || areaValue <= 0 || countDecimals(areaValue) > 2)
      ? "Ingresa un área mayor a 0 con máximo 2 decimales."
      : null
  const coefficientError =
    coefficient.trim() !== "" &&
    (coefficientValue === null ||
      coefficientValue < 0 ||
      coefficientValue > 100 ||
      countDecimals(coefficientValue) > 6)
      ? "Ingresa un porcentaje entre 0 y 100 con máximo 6 decimales."
      : null

  const isValid =
    number.trim() !== "" &&
    coefficientValue !== null &&
    !areaError &&
    !coefficientError
  const isDirty = unit
    ? type !== unit.type ||
      tower.trim() !== unit.tower ||
      number.trim() !== unit.number ||
      areaValue !== unit.area ||
      coefficientValue !== unit.coefficient ||
      active !== unit.active
    : true

  const canSuggest = areaValue !== null && areaValue > 0 && !areaError

  // Coefficient proportional to the area: this unit's area over the active
  // area of the condominium (counting this unit once).
  const handleSuggest = async () => {
    if (!canSuggest || areaValue === null) return
    const repo = createUnitRepo()
    const summary = await runSuggest(repo.summary())
    if (!summary) return

    const countsNow = isEdit && unit.active
    const ownArea = countsNow ? (unit.area ?? 0) : 0
    const ownCoefficient = countsNow ? unit.coefficient : 0
    const othersArea = summary.totalArea - ownArea
    const othersCoefficient = summary.totalCoefficient - ownCoefficient
    const value = suggestCoefficient(areaValue, othersArea)
    if (value === null) return

    const totalArea = othersArea + areaValue
    const available = Math.max(0, 100 - othersCoefficient)
    setCoefficient(toDecimalInput(value))
    setSuggestion({ totalArea, available, value })
  }

  const handleAreaChange = (value: string) => {
    setArea(value)
    setSuggestion(null)
  }

  const handleCoefficientChange = (value: string) => {
    setCoefficient(value)
    setSuggestion(null)
  }

  // The suggestion does not fit: register the unit without coefficient and
  // normalize every unit later with the recalculation by area.
  const handleLeaveAtZero = () => {
    setCoefficient("0")
    setSuggestion(null)
  }

  const hint =
    suggestion && areaValue !== null
      ? suggestionHint(suggestion, areaValue)
      : { text: COEFFICIENT_HINT, warning: false }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid || !isDirty || coefficientValue === null) return

    const payload = {
      type,
      tower: tower.trim(),
      number: number.trim(),
      area: areaValue,
      coefficient: coefficientValue,
    }
    const repo = createUnitRepo()
    const result = await run(
      unit
        ? repo.update({ id: unit.id, ...payload, active })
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
          <DialogTitle>{isEdit ? "Editar unidad" : "Nueva unidad"}</DialogTitle>
          <DialogDescription>
            El coeficiente es el porcentaje de la copropiedad que corresponde a
            la unidad; pondera el quórum y las votaciones.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="unit-type">Tipo</Label>
            <Select
              value={type}
              onValueChange={(value) => value && setType(value as UnitType)}
            >
              <SelectTrigger
                id="unit-type"
                className="w-full"
                disabled={loading}
              >
                <SelectValue>{UNIT_TYPE_LABELS[type]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {UNIT_TYPES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {UNIT_TYPE_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="unit-tower">Torre / bloque</Label>
            <Input
              id="unit-tower"
              value={tower}
              onChange={(e) => setTower(e.target.value)}
              placeholder="Opcional"
              maxLength={30}
              autoComplete="off"
              disabled={loading}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="unit-number">Número</Label>
            <Input
              id="unit-number"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="101"
              maxLength={20}
              autoComplete="off"
              disabled={loading}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="unit-area">Área privada (m²)</Label>
            <Input
              id="unit-area"
              value={area}
              onChange={(e) => handleAreaChange(e.target.value)}
              placeholder="Opcional"
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={areaError ? true : undefined}
              aria-describedby={areaError ? "unit-area-error" : undefined}
              disabled={loading}
            />
            {areaError && (
              <p id="unit-area-error" className="text-xs text-destructive">
                {areaError}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="unit-coefficient">Coeficiente (%)</Label>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleSuggest}
                disabled={loading || suggesting || !canSuggest}
                title={canSuggest ? SUGGEST_TITLE : SUGGEST_NEEDS_AREA}
                aria-label="Sugerir coeficiente por área"
              >
                {suggesting ? (
                  <Loader2
                    className="animate-spin"
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkles data-icon="inline-start" aria-hidden="true" />
                )}
                Sugerir
              </Button>
            </div>
            <Input
              id="unit-coefficient"
              value={coefficient}
              onChange={(e) => handleCoefficientChange(e.target.value)}
              placeholder="2,735849"
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={coefficientError ? true : undefined}
              aria-describedby="unit-coefficient-hint"
              disabled={loading}
              required
            />
            <p
              id="unit-coefficient-hint"
              aria-live="polite"
              className={cn(
                "text-xs text-muted-foreground",
                hint.warning && "text-amber-700 dark:text-amber-400",
                coefficientError && "text-destructive"
              )}
            >
              {coefficientError ?? hint.text}
            </p>
            {hint.warning && !coefficientError && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="self-start"
                onClick={handleLeaveAtZero}
                disabled={loading}
              >
                Dejar en 0 %
              </Button>
            )}
          </div>
          {isEdit && (
            <div className="flex items-start gap-3 sm:col-span-2">
              <Checkbox
                id="unit-active"
                checked={active}
                onCheckedChange={(c) => setActive(c === true)}
                disabled={loading}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="unit-active">Unidad activa</Label>
                <p className="text-sm text-muted-foreground">
                  Las unidades inactivas no suman coeficiente ni participan en
                  asambleas.
                </p>
              </div>
            </div>
          )}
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
            {isEdit ? "Guardar cambios" : "Crear unidad"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
