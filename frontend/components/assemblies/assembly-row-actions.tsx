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

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { suggestedAction, type AssemblyActionKey } from "@/lib/assembly-actions"

import { Button } from "@/components/ui/button"
import type { PermissionPath } from "@/lib/auth"
import { useAuth } from "@/hooks/use-auth"
import { cn } from "@/lib/utils"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import type { AssemblyModel } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { minutesFileName, reportFileName } from "@/lib/minutes-review"
import { saveFile } from "@/lib/save-file"
import {
  ChevronDown,
  DoorOpen,
  FileSpreadsheet,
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

interface Props {
  assembly: AssemblyModel
  label: string
  // Detail page: a taller button that fills the width on the phone.
  large?: boolean
}

interface RowAction {
  key: AssemblyActionKey
  icon: LucideIcon
  text: string
  permissionPath: PermissionPath
  description: string
  ariaLabel: string
  disabled: boolean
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
  const { authorizedTo, loading: authLoading } = useAuth()
  const isDraft = assembly.status === "DRAFT"
  const isConvened = assembly.status === "CONVENED"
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
    if (blob) saveFile(blob, minutesFileName(assembly.scheduledAt))
  }

  // F4-06: attendance and results in Excel (D-042).
  const [exporting, setExporting] = useState(false)

  const handleReport = async () => {
    setExporting(true)
    const blob = await run(createAssemblyRepo().downloadReport(assembly.id))
    setExporting(false)
    if (blob) saveFile(blob, reportFileName(assembly.scheduledAt))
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
      onClick: () => setConfirmOpen(true),
    },
    {
      key: "conduct",
      // Once convened, the next step is opening the registration, which
      // is done in «Conducir»: the button says so.
      icon: isConvened ? DoorOpen : Gavel,
      text: isConvened ? "Abrir registro" : "Conducir",
      permissionPath: "/asambleas/conducir",
      description: isDraft ? "Disponible al convocar" : "Conducir",
      ariaLabel: isConvened
        ? `Abrir el registro de ${label}`
        : `Conducir ${label}`,
      disabled: isDraft,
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
      onClick: () => router.push(`/asambleas/${assembly.id}/mesa`),
    },
    {
      key: "minutes",
      icon: downloading ? Loader2 : FileText,
      busy: downloading,
      text: "Acta",
      permissionPath: "/asambleas/acceso",
      description: finished ? "Acta" : "Disponible al finalizar",
      ariaLabel: `Acta de ${label}`,
      disabled: !finished || downloading,
      // F4-02: whoever prepares the minutes opens their page.
      onClick: authorizedTo("/asambleas/acta")
        ? () => router.push(`/asambleas/${assembly.id}/acta`)
        : handleMinutes,
    },
    {
      key: "report",
      icon: exporting ? Loader2 : FileSpreadsheet,
      busy: exporting,
      text: "Excel",
      permissionPath: "/asambleas/acceso",
      description: finished
        ? "Asistencia y resultados"
        : "Disponible al finalizar",
      ariaLabel: `Excel de ${label}`,
      disabled: !finished || exporting,
      onClick: handleReport,
    },
    {
      key: "audit",
      icon: ShieldCheck,
      text: "Auditoría",
      permissionPath: "/asambleas/auditoria",
      description: hasTrail ? "Auditoría" : "Disponible al abrir el registro",
      ariaLabel: `Auditoría de ${label}`,
      disabled: !hasTrail,
      onClick: () => router.push(`/asambleas/${assembly.id}/auditoria`),
    },
  ]

  const main = suggestedAction(
    assembly.status,
    actions.map((action) => ({
      key: action.key,
      enabled: !action.disabled,
      allowed: !authLoading && authorizedTo(action.permissionPath),
    }))
  )
  const mainAction = actions.find((action) => action.key === main)
  // Actions without permission are left out: the menu only lists what the
  // person can do now or later in the assembly.
  const menuActions = actions.filter(
    (action) => action.key !== main && authorizedTo(action.permissionPath)
  )
  const hasMenu = authLoading || menuActions.length > 0

  const MainIcon = mainAction?.icon
  const height = large ? "h-11 text-base [&_svg]:size-5!" : "h-9"

  return (
    <>
      <div
        className={cn(
          "flex items-stretch",
          large && "w-full sm:w-auto",
          !large && "justify-end"
        )}
      >
        {mainAction && MainIcon && (
          <Button
            type="button"
            aria-label={mainAction.ariaLabel}
            onClick={mainAction.onClick}
            className={cn(
              height,
              "gap-2 px-4",
              hasMenu && "rounded-r-none",
              large && "flex-1 sm:flex-none"
            )}
          >
            <MainIcon
              aria-hidden="true"
              className={cn(mainAction.busy && "animate-spin")}
            />
            {mainAction.text}
          </Button>
        )}
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant={mainAction ? "default" : "outline"}
                  aria-label={`Más acciones de ${label}`}
                  disabled={authLoading}
                  className={cn(
                    height,
                    mainAction && "rounded-l-none border-l px-2.5",
                    mainAction && "border-l-primary-foreground/30",
                    !mainAction && "gap-2 px-4"
                  )}
                />
              }
            >
              {!mainAction && "Acciones"}
              <ChevronDown aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-56">
              {menuActions.map((action) => {
                const Icon = action.icon
                return (
                  <DropdownMenuItem
                    key={action.key}
                    disabled={action.disabled}
                    aria-label={action.ariaLabel}
                    onClick={action.onClick}
                    className={cn(
                      "items-start py-2.5",
                      large && "text-base [&_svg]:size-5!"
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn("mt-0.5", action.busy && "animate-spin")}
                    />
                    <span className="flex flex-col gap-0.5">
                      {action.text}
                      {action.disabled && (
                        <span className="text-xs font-normal">
                          {action.description}
                        </span>
                      )}
                    </span>
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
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
