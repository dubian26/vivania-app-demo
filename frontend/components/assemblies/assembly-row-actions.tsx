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
import type { PermissionPath } from "@/lib/auth"
import { cn } from "@/lib/utils"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import type { AssemblyModel } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { saveFile } from "@/lib/save-file"
import {
  FileText,
  Gavel,
  Loader2,
  Pencil,
  ScanLine,
  Send,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { AssemblyFormDialog } from "./assembly-form-dialog"

const CONVENE_MESSAGE =
  "Se congelará el padrón (unidades, coeficientes y propietarios) y se " +
  "enviará la convocatoria por correo a cada propietario. Después no " +
  "podrás cambiar la fecha, la hora ni el lugar."
const NOT_DRAFT = "Solo se modifican asambleas en borrador"

// Day of the assembly in Colombia, for the name of the file.
const minutesDay = (at: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(
    new Date(at)
  )

interface Props {
  assembly: AssemblyModel
  label: string
  // Detail page: large buttons with icon and text; the list keeps icons.
  large?: boolean
}

interface RowAction {
  key: string
  icon: LucideIcon
  text: string
  permissionPath: PermissionPath
  description: string
  ariaLabel: string
  disabled: boolean
  // The step that comes next: drawn as the main button.
  main: boolean
  // Shown while the action works (a spinning icon).
  busy?: boolean
  onClick: () => void
}

export function AssemblyRowActions({ assembly, label, large }: Props) {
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

  // F4-04: the audit trail starts when the registration opens.
  const hasTrail = !["DRAFT", "CONVENED"].includes(assembly.status)

  // F4-01: the minutes are drafted once the assembly finished (D-040).
  const finished = assembly.status === "FINISHED"
  const [downloading, setDownloading] = useState(false)

  const handleMinutes = async () => {
    setDownloading(true)
    const blob = await run(createAssemblyRepo().downloadMinutes(assembly.id))
    setDownloading(false)
    if (blob) saveFile(blob, `Acta ${minutesDay(assembly.scheduledAt)}.pdf`)
  }

  const handleConvene = async () => {
    const repo = createAssemblyRepo()
    const result = await run(repo.convene(assembly.id))
    if (!result) return
    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  const actions: RowAction[] = [
    {
      key: "edit",
      icon: Pencil,
      text: "Editar",
      permissionPath: "/asambleas/editar",
      description: isDraft ? "Editar" : NOT_DRAFT,
      ariaLabel: `Editar ${label}`,
      disabled: !isDraft,
      main: false,
      onClick: () => setEditOpen(true),
    },
    {
      key: "convene",
      icon: Send,
      text: "Convocar",
      permissionPath: "/asambleas/convocar",
      description: isDraft ? "Convocar" : "Ya fue convocada",
      ariaLabel: `Convocar ${label}`,
      disabled: !isDraft,
      main: isDraft,
      onClick: () => setConfirmOpen(true),
    },
    {
      key: "conduct",
      icon: Gavel,
      text: "Conducir",
      permissionPath: "/asambleas/conducir",
      description: isDraft ? "Disponible al convocar" : "Conducir",
      ariaLabel: `Conducir ${label}`,
      disabled: isDraft,
      main: !isDraft && assembly.status !== "FINISHED",
      onClick: () => router.push(`/asambleas/${assembly.id}/conducir`),
    },
    {
      key: "desk",
      icon: ScanLine,
      text: "Mesa",
      permissionPath: "/asambleas/mesa",
      description: deskOpen
        ? "Mesa de registro"
        : "Disponible con el registro abierto",
      ariaLabel: `Mesa de registro de ${label}`,
      disabled: !deskOpen,
      main: false,
      onClick: () => router.push(`/asambleas/${assembly.id}/mesa`),
    },
    {
      key: "minutes",
      icon: downloading ? Loader2 : FileText,
      busy: downloading,
      text: "Acta",
      permissionPath: "/asambleas/acceso",
      description: finished ? "Descargar acta" : "Disponible al finalizar",
      ariaLabel: `Acta de ${label}`,
      disabled: !finished || downloading,
      main: finished,
      onClick: handleMinutes,
    },
    {
      key: "audit",
      icon: ShieldCheck,
      text: "Auditoría",
      permissionPath: "/asambleas/auditoria",
      description: hasTrail ? "Auditoría" : "Disponible al abrir el registro",
      ariaLabel: `Auditoría de ${label}`,
      disabled: !hasTrail,
      main: false,
      onClick: () => router.push(`/asambleas/${assembly.id}/auditoria`),
    },
  ]

  return (
    <>
      {large ? (
        <div
          className={cn(
            "grid grid-cols-2 gap-2",
            "sm:flex sm:flex-wrap sm:justify-end"
          )}
        >
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <AuthButton
                key={action.key}
                permissionPath={action.permissionPath}
                description={action.disabled ? action.description : undefined}
                type="button"
                variant={action.main ? "default" : "outline"}
                aria-label={action.ariaLabel}
                disabled={action.disabled}
                onClick={action.onClick}
                className={cn(
                  "h-11 w-full gap-2 rounded-2xl px-4 text-base",
                  "sm:w-auto [&_svg]:size-5!"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(action.busy && "animate-spin")}
                />
                {action.text}
              </AuthButton>
            )
          })}
        </div>
      ) : (
        <div className="flex items-center justify-end gap-1">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <AuthButton
                key={action.key}
                permissionPath={action.permissionPath}
                description={action.description}
                type="button"
                variant="ghost"
                size="icon"
                aria-label={action.ariaLabel}
                disabled={action.disabled}
                onClick={action.onClick}
                className={cn(
                  "[&_svg]:size-5!",
                  !action.disabled && "text-primary"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(action.busy && "animate-spin")}
                />
              </AuthButton>
            )
          })}
        </div>
      )}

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
