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
import {
  countDecimals,
  parseDecimal,
  toDecimalInput,
} from "@/lib/number-format"
import {
  UNIT_TYPE_LABELS,
  UNIT_TYPES,
  type UnitModel,
  type UnitType,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"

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
  const { showMessage } = useAppContext()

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
      coefficientValue <= 0 ||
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
              onChange={(e) => setArea(e.target.value)}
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
            <Label htmlFor="unit-coefficient">Coeficiente (%)</Label>
            <Input
              id="unit-coefficient"
              value={coefficient}
              onChange={(e) => setCoefficient(e.target.value)}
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
              className={
                coefficientError
                  ? "text-xs text-destructive"
                  : "text-xs text-muted-foreground"
              }
            >
              {coefficientError ??
                "Hasta 6 decimales. Puedes usar coma decimal."}
            </p>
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
