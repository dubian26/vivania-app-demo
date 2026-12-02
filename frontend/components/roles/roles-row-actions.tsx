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
import { PermissionFormDialog } from "@/components/permission/permission-form-dialog"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import type { RoleModel } from "@/models/role-model"
import { createRoleRepo } from "@/repositories/role-repository"
import { Loader2, Lock, Pencil, Trash2 } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useState } from "react"
import { RoleFormDialog } from "./role-form-dialog"

interface Props {
  role: RoleModel
}

export function RolesRowActions({ role }: Props) {
  const { refresh } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [permissionsOpen, setPermissionsOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleDelete = async () => {
    const result = await run(createRoleRepo().delete(role.id))
    if (!result) return

    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <AuthButton
          permissionPath="/roles/permisos/acceso"
          description="Gestionar permisos"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Gestionar permisos de ${role.name}`}
          className="cursor-pointer"
          onClick={() => setPermissionsOpen(true)}
        >
          <Lock aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/roles/editar"
          description="Editar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Editar ${role.name}`}
          className="cursor-pointer"
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/roles/inactivar"
          description="Eliminar"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Eliminar ${role.name}`}
          className="cursor-pointer text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 aria-hidden="true" />
        </AuthButton>
      </div>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => !open && setConfirmOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar rol</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Seguro que deseas eliminar el rol {role.name}? Esta acción es
              permanente y no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={loading}
            >
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <RoleFormDialog
        open={editOpen}
        role={role}
        onOpenChange={setEditOpen}
        onSaved={() => refresh()}
      />
      <PermissionFormDialog
        open={permissionsOpen}
        role={role}
        onOpenChange={setPermissionsOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
