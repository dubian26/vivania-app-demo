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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import type { CondominiumModel } from "@/models/condominium-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"
import { cn } from "@/lib/utils"

interface Props {
  open: boolean
  condominium?: CondominiumModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

// Create/edit dialog. The key resets the fields when the target changes.
export function CondominiumFormDialog({
  open,
  condominium,
  onOpenChange,
  onSaved,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <CondominiumForm
          key={condominium?.id ?? "create"}
          condominium={condominium ?? null}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  )
}

interface FormProps {
  condominium: CondominiumModel | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

const TAX_ID_RE = /^\d{6,15}(-\d)?$/

const CREATE_DESCRIPTION =
  "Registra un conjunto, edificio o condominio. Luego podrás asignar " +
  "su administrador y cargar sus unidades."
const EDIT_DESCRIPTION = "Actualiza los datos generales de la copropiedad."

function CondominiumForm({ condominium, onOpenChange, onSaved }: FormProps) {
  const isEdit = condominium !== null
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()

  const [fields, setFields] = useState({
    name: condominium?.name ?? "",
    taxId: condominium?.taxId ?? "",
    address: condominium?.address ?? "",
    city: condominium?.city ?? "",
    phone: condominium?.phone ?? "",
    email: condominium?.email ?? "",
  })
  const [active, setActive] = useState(condominium?.active ?? true)

  const set = (key: keyof typeof fields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  const trimmed: typeof fields = {
    name: fields.name.trim(),
    taxId: fields.taxId.trim(),
    address: fields.address.trim(),
    city: fields.city.trim(),
    phone: fields.phone.trim(),
    email: fields.email.trim(),
  }

  const taxIdInvalid = trimmed.taxId !== "" && !TAX_ID_RE.test(trimmed.taxId)
  const isValid =
    trimmed.name.length >= 3 &&
    TAX_ID_RE.test(trimmed.taxId) &&
    trimmed.address.length >= 5 &&
    trimmed.city.length >= 2
  const isDirty = condominium ? hasChanges(condominium) : true

  function hasChanges(current: CondominiumModel) {
    if (active !== current.active) return true

    const keys = Object.keys(trimmed) as (keyof typeof fields)[]
    return keys.some((key) => trimmed[key] !== (current[key] ?? ""))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid || !isDirty) return

    const payload = {
      ...trimmed,
      phone: trimmed.phone || null,
      email: trimmed.email || null,
    }
    const repo = createCondominiumRepo()
    const result = await run(
      condominium
        ? repo.update({ id: condominium.id, ...payload, active })
        : repo.create(payload)
    )
    if (!result) return

    showMessage(result.message)
    onOpenChange(false)
    onSaved()
  }

  return (
    <DialogContent
      className={cn("max-h-[calc(100dvh-2rem)] overflow-y-auto", "sm:max-w-xl")}
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Editar copropiedad" : "Nueva copropiedad"}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? EDIT_DESCRIPTION : CREATE_DESCRIPTION}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="condo-name">Nombre</Label>
            <Input
              id="condo-name"
              value={fields.name}
              onChange={(e) => set("name")(e.target.value)}
              placeholder="Conjunto Residencial Los Almendros"
              autoComplete="organization"
              maxLength={100}
              disabled={loading}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="condo-tax-id">NIT</Label>
            <Input
              id="condo-tax-id"
              value={fields.taxId}
              onChange={(e) => set("taxId")(e.target.value)}
              placeholder="900123456-1"
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              aria-invalid={taxIdInvalid || undefined}
              aria-describedby="condo-tax-id-hint"
              disabled={loading}
              required
            />
            <p id="condo-tax-id-hint" className="text-xs text-muted-foreground">
              Solo dígitos y, opcionalmente, el dígito de verificación.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="condo-city">Ciudad</Label>
            <Input
              id="condo-city"
              value={fields.city}
              onChange={(e) => set("city")(e.target.value)}
              placeholder="Bogotá"
              autoComplete="address-level2"
              maxLength={60}
              disabled={loading}
              required
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="condo-address">Dirección</Label>
            <Input
              id="condo-address"
              value={fields.address}
              onChange={(e) => set("address")(e.target.value)}
              placeholder="Calle 45 # 12-30"
              autoComplete="street-address"
              maxLength={150}
              disabled={loading}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="condo-phone">Teléfono</Label>
            <Input
              id="condo-phone"
              type="tel"
              value={fields.phone}
              onChange={(e) => set("phone")(e.target.value)}
              placeholder="Opcional"
              autoComplete="tel"
              maxLength={20}
              disabled={loading}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="condo-email">Correo de la administración</Label>
            <Input
              id="condo-email"
              type="email"
              value={fields.email}
              onChange={(e) => set("email")(e.target.value)}
              placeholder="Opcional"
              autoComplete="email"
              maxLength={100}
              disabled={loading}
            />
          </div>
          {isEdit && (
            <div className="flex items-start gap-3 sm:col-span-2">
              <Checkbox
                id="condo-active"
                checked={active}
                onCheckedChange={(checked) => setActive(checked === true)}
                disabled={loading}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="condo-active">Copropiedad activa</Label>
                <p className="text-sm text-muted-foreground">
                  Una copropiedad inactiva no puede ser seleccionada por sus
                  miembros.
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
            {isEdit ? "Guardar cambios" : "Crear copropiedad"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
