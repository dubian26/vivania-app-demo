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
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import type { AssemblyModel } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Gavel, Loader2, Pencil, ScanLine, Send } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { AssemblyFormDialog } from "./assembly-form-dialog"

const CONVENE_MESSAGE =
  "Se congelará el padrón (unidades, coeficientes y propietarios) y se " +
  "enviará la convocatoria por correo a cada propietario. Después no " +
  "podrás cambiar la fecha, la hora ni el lugar."
const NOT_DRAFT = "Solo se modifican asambleas en borrador"

interface Props {
  assembly: AssemblyModel
  label: string
}

export function AssemblyRowActions({ assembly, label }: Props) {
  const { refresh } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const router = useRouter()
  const isDraft = assembly.status === "DRAFT"
  // F3-01: the desk works while the assembly is open (D-030).
  const deskOpen = ["REGISTRATION", "IN_PROGRESS", "SUSPENDED"].includes(
    assembly.status
  )

  const handleConvene = async () => {
    const repo = createAssemblyRepo()
    const result = await run(repo.convene(assembly.id))
    if (!result) return
    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <AuthButton
          permissionPath="/asambleas/editar"
          description={isDraft ? "Editar" : NOT_DRAFT}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Editar ${label}`}
          disabled={!isDraft}
          onClick={() => setEditOpen(true)}
        >
          <Pencil aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/asambleas/convocar"
          description={isDraft ? "Convocar" : "Ya fue convocada"}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Convocar ${label}`}
          disabled={!isDraft}
          onClick={() => setConfirmOpen(true)}
        >
          <Send aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/asambleas/conducir"
          description={isDraft ? "Disponible al convocar" : "Conducir"}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Conducir ${label}`}
          disabled={isDraft}
          onClick={() => router.push(`/asambleas/${assembly.id}/conducir`)}
        >
          <Gavel aria-hidden="true" />
        </AuthButton>
        <AuthButton
          permissionPath="/asambleas/mesa"
          description={
            deskOpen ? "Mesa de registro" : "Disponible con el registro abierto"
          }
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Mesa de registro de ${label}`}
          disabled={!deskOpen}
          onClick={() => router.push(`/asambleas/${assembly.id}/mesa`)}
        >
          <ScanLine aria-hidden="true" />
        </AuthButton>
      </div>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => !open && setConfirmOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Convocar asamblea</AlertDialogTitle>
            <AlertDialogDescription>{CONVENE_MESSAGE}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConvene} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Convocar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AssemblyFormDialog
        open={editOpen}
        assembly={assembly}
        onOpenChange={setEditOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
