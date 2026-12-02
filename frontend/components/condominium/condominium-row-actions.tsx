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
import type { CondominiumModel } from "@/models/condominium-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { Ban, Loader2, Pencil, UsersRound } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useState } from "react"
import { CondominiumFormDialog } from "./condominium-form-dialog"
import { MembersDialog } from "./members-dialog"

interface Props {
  condominium: CondominiumModel
}

export function CondominiumRowActions({ condominium }: Props) {
  const { refresh } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [membersOpen, setMembersOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleDeactivate = async () => {
    const condominiumRepo = createCondominiumRepo()
    const result = await run(condominiumRepo.deactivate(condominium.id))
    if (!result) return
    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <AuthButton
          permissionPath="/copropiedades/miembros"
          description="Miembros"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Gestionar miembros de ${condominium.name}`}
          onClick={() => setMembersOpen(true)}
        >
          <UsersRound aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/copropiedades/editar"
          description="Editar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Editar ${condominium.name}`}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/copropiedades/inactivar"
          description="Inactivar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Inactivar ${condominium.name}`}
          className="text-destructive hover:text-destructive"
          disabled={!condominium.active}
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
            <AlertDialogTitle>Inactivar copropiedad</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Seguro que deseas inactivar {condominium.name}? Sus miembros no
              podrán seleccionarla hasta que la reactives desde Editar. Las
              unidades e historial se conservan.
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

      <CondominiumFormDialog
        open={editOpen}
        condominium={condominium}
        onOpenChange={setEditOpen}
        onSaved={() => refresh()}
      />
      <MembersDialog
        open={membersOpen}
        condominium={condominium}
        onOpenChange={setMembersOpen}
      />
    </>
  )
}
