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
import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import { unitLabel, type DeskPreviewModel } from "@/models/desk-model"
import {
  AlertTriangle,
  Loader2,
  LogIn,
  LogOut,
  SmartphoneNfc,
  UserCheck,
} from "lucide-react"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 4 })} %`

export type DeskMove = "leave" | "return" | "release"

interface Props {
  preview: DeskPreviewModel | null
  saving: boolean
  onConfirm: () => void
  // F3-05: records the exit or the return of a registered person; F3-13
  // frees the phone bound to the pass.
  onMove: (kind: DeskMove) => void
  onClose: () => void
}

function describe(preview: DeskPreviewModel) {
  const registered = preview.registered
  if (registered?.leftAt) {
    return `Salió a las ${formatAssemblyTime(registered.leftAt)}`
  }
  if (registered?.absentSince) {
    return (
      "Ausente desde las " +
      `${formatAssemblyTime(registered.absentSince)}: no confirmó en la ` +
      "verificación de presencia."
    )
  }
  if (registered) {
    return (
      `Registrada a las ${formatAssemblyTime(registered.registeredAt)} ` +
      `por ${registered.registeredName}.`
    )
  }
  return preview.canRegister
    ? `Coeficiente que se registra: ${percent(preview.coefficient)}.`
    : "No se puede registrar."
}

/** F3-01: who the person is and what they bring, before registering. */
export function CheckInDialog({
  preview,
  saving,
  onConfirm,
  onMove,
  onClose,
}: Props) {
  const spinner = <Loader2 className="animate-spin" data-icon="inline-start" />
  const canRelease = preview?.registered?.hasDevice === true
  const canAct =
    preview !== null &&
    (preview.canRegister || preview.canLeave || preview.canReturn || canRelease)
  return (
    <Dialog open={preview !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        {preview && (
          <>
            <DialogHeader>
              <DialogTitle>{preview.fullName}</DialogTitle>
              <DialogDescription>{describe(preview)}</DialogDescription>
            </DialogHeader>

            {preview.alerts.length > 0 && (
              <ul
                className={cn(
                  "flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm",
                  "border-amber-500/40 bg-amber-500/10 text-amber-800",
                  "dark:text-amber-300"
                )}
              >
                {preview.alerts.map((alert) => (
                  <li key={alert} className="flex gap-2">
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    {alert}
                  </li>
                ))}
              </ul>
            )}

            {preview.units.length > 0 && (
              <ul className="flex flex-col divide-y divide-border/60 text-sm">
                {preview.units.map((unit) => (
                  <li
                    key={unit.rollUnitId}
                    className="flex items-start justify-between gap-3 py-2"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span
                        className={cn(
                          "font-medium",
                          unit.takenBy && "text-muted-foreground line-through"
                        )}
                      >
                        {unitLabel(unit)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {unit.grantorName
                          ? `Por poder de ${unit.grantorName}`
                          : "Propia"}
                      </span>
                    </div>
                    <span className="shrink-0 tabular-nums">
                      {percent(unit.coefficient)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={saving}
              >
                {canAct ? "Cancelar" : "Cerrar"}
              </Button>
              {preview.canRegister && (
                <Button type="button" onClick={onConfirm} disabled={saving}>
                  {saving ? spinner : <UserCheck data-icon="inline-start" />}
                  Registrar
                </Button>
              )}
              {canRelease && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onMove("release")}
                  disabled={saving}
                >
                  {saving ? (
                    spinner
                  ) : (
                    <SmartphoneNfc data-icon="inline-start" />
                  )}
                  Liberar celular
                </Button>
              )}
              {preview.canLeave && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => onMove("leave")}
                  disabled={saving}
                >
                  {saving ? spinner : <LogOut data-icon="inline-start" />}
                  Registrar salida
                </Button>
              )}
              {preview.canReturn && (
                <Button
                  type="button"
                  onClick={() => onMove("return")}
                  disabled={saving}
                >
                  {saving ? spinner : <LogIn data-icon="inline-start" />}
                  Registrar regreso
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
