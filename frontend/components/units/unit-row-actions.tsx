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

import { AuthButton } from "@/components/common/auth-button"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import type { UnitModel } from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { Ban, Loader2, Pencil, UsersRound } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useState } from "react"
import { ResidentsDialog } from "./residents-dialog"
import { UnitFormDialog } from "./unit-form-dialog"

interface Props {
  unit: UnitModel
  label: string
}

export function UnitRowActions({ unit, label }: Props) {
  const { refresh } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [residentsOpen, setResidentsOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleDeactivate = async () => {
    const unitRepo = createUnitRepo()
    const result = await run(unitRepo.deactivate(unit.id))
    if (!result) return
    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <AuthButton
          permissionPath="/unidades/residentes"
          description="Personas"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Personas de la unidad ${label}`}
          onClick={() => setResidentsOpen(true)}
        >
          <UsersRound aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/unidades/editar"
          description="Editar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Editar unidad ${label}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/unidades/inactivar"
          description="Inactivar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Inactivar unidad ${label}`}
          className="text-destructive hover:text-destructive"
          disabled={!unit.active}
          onClick={() => setConfirmOpen(true)}
        >
          <Ban aria-hidden="true" />
        </AuthButton>
      </div>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => !open && setConfirmOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Inactivar unidad</AlertDialogTitle>
            <AlertDialogDescription>
              La unidad {label} dejará de sumar coeficiente y no participará en
              asambleas. Puedes reactivarla desde Editar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDeactivate}
              disabled={loading}
            >
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Inactivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <UnitFormDialog
        open={editOpen}
        unit={unit}
        onOpenChange={setEditOpen}
        onSaved={() => refresh()}
      />
      <ResidentsDialog
        open={residentsOpen}
        unit={unit}
        unitLabel={label}
        onOpenChange={setResidentsOpen}
        onChanged={() => refresh()}
      />
    </>
  )
}
