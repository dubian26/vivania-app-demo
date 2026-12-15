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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { useLiveChanges } from "@/hooks/use-live-changes"
import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { deviceKey, savePass } from "@/lib/device-key"
import { cn } from "@/lib/utils"
import {
  PASS_STATE_LABELS,
  type PassModel,
  type PassState,
  type VoteAnswer,
} from "@/models/presence-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  CheckCircle2,
  Loader2,
  LogOut,
  ScanLine,
  Smartphone,
  TriangleAlert,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { RoomQrDialog } from "./room-qr-dialog"
import { VoteCard } from "./vote-card"

/** Polling when the live socket does not reach the phone. */
export const PASS_POLL_MS = 4000
/** With the socket open: a check in case a message was lost. */
export const PASS_SAFETY_MS = 30_000
/** Spreads the reads of many phones after one change (a voting opens). */
const PASS_JITTER_MS = 1500
const MAX_CHECK_WAIT_MS = 10 * 60_000

const LEAVE_MESSAGE =
  "Tu coeficiente deja de contar para el quórum y no podrás votar. Si " +
  "vuelves, pasa por la mesa de registro."

const OTHER_DEVICE =
  "Tu pase está activo en otro celular: desde aquí no puedes confirmar tu " +
  "presencia ni votar. Si cambiaste de teléfono, pide a la mesa de " +
  "registro que lo libere."

const STATE_STYLES: Record<PassState, string> = {
  NOT_REGISTERED: "",
  PRESENT: "border-primary/40 bg-primary/10 text-primary",
  ABSENT:
    "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  LEFT: "border-border bg-muted text-muted-foreground",
}

function stateText(pass: PassModel) {
  switch (pass.state) {
    case "NOT_REGISTERED":
      return "Cuando pases por la mesa de registro, aquí verás tu asistencia."
    case "ABSENT":
      return (
        "No confirmaste en la última verificación: tu coeficiente no " +
        "cuenta. Confirma en la próxima o pasa por la mesa de registro."
      )
    case "LEFT":
      return "Saliste de la asamblea. Si vuelves, pasa por la mesa de registro."
    default:
      return "Tu coeficiente cuenta para el quórum."
  }
}

const boxClass = cn(
  "flex flex-col gap-2 rounded-lg border p-3 text-sm",
  "sm:flex-row sm:items-center sm:justify-between"
)

interface Props {
  token: string
}

/**
 * F3-13/F3-06/F3-07 (D-032): the pass on the phone. The first phone that
 * opens it after the desk keeps it; from it the person confirms presence
 * by scanning the room QR and can leave the assembly.
 */
export function PassPanel({ token }: Props) {
  const { showMessage } = useAppContext()
  const { run, loading } = useAsync()
  const [pass, setPass] = useState<PassModel | null>(null)
  const [scanning, setScanning] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const next = await createAssemblyRepo().getPass({
        token,
        deviceKey: deviceKey(),
      })
      if (next) setPass(next)
    } catch {
      // Offline for a moment: the next check retries.
    }
  }, [token])

  useEffect(() => {
    const first = setTimeout(() => void load(), 0)
    return () => clearTimeout(first)
  }, [load])

  // T-09 (D-036): the live socket says when to read the pass again.
  const target = useMemo(() => ({ pass: token }), [token])
  useLiveChanges(target, () => void load(), {
    pollMs: PASS_POLL_MS,
    safetyMs: PASS_SAFETY_MS,
    jitterMs: PASS_JITTER_MS,
  })

  // A presence check ends by time: read the pass when it does.
  const closesAt = pass?.verification?.closesAt
  useEffect(() => {
    if (!closesAt) return
    const wait = Date.parse(closesAt) - Date.now() + 1000
    // A check lasts 2 minutes; anything longer is not worth a timer.
    if (!(wait < MAX_CHECK_WAIT_MS)) return
    const timer = setTimeout(() => void load(), Math.max(wait, 0))
    return () => clearTimeout(timer)
  }, [closesAt, load])

  const assemblyId = pass?.assemblyId
  useEffect(() => {
    if (!assemblyId) return
    savePass(assemblyId, { token, returnTo: window.location.pathname })
  }, [assemblyId, token])

  if (!pass) return null

  const input = () => ({ token, deviceKey: deviceKey() })

  const handleCode = async (code: string) => {
    const result = await run(
      createAssemblyRepo().confirmPresence({ ...input(), code })
    )
    if (!result) return
    showMessage(result.message)
    setScanning(false)
    await load()
  }

  const handleVote = async ({ choice, option }: VoteAnswer) => {
    if (!pass.voting) return false
    const result = await run(
      createAssemblyRepo().castVote({
        ...input(),
        votingId: pass.voting.id,
        choice,
        ...(option !== null && { option }),
      })
    )
    if (!result) return false
    showMessage(result.message)
    await load()
    return true
  }

  const handleLeave = async () => {
    const result = await run(createAssemblyRepo().leaveByPass(input()))
    if (!result) return
    showMessage(result.message)
    setLeaving(false)
    await load()
  }

  const verification = pass.verification
  const canConfirm =
    verification !== null &&
    !verification.confirmed &&
    pass.device === "THIS" &&
    pass.state !== "LEFT"

  return (
    <div className="flex w-full flex-col gap-2">
      {pass.state !== "NOT_REGISTERED" && (
        <div className={cn(boxClass, "border-border/70")}>
          <div className="flex flex-col gap-1">
            <Badge
              variant="outline"
              className={cn("w-fit", STATE_STYLES[pass.state])}
            >
              {PASS_STATE_LABELS[pass.state]}
            </Badge>
            <p className="text-muted-foreground">{stateText(pass)}</p>
          </div>
          {pass.canLeave && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start sm:self-auto"
              onClick={() => setLeaving(true)}
            >
              <LogOut data-icon="inline-start" />
              Me retiro
            </Button>
          )}
        </div>
      )}
      {pass.device === "OTHER" && (
        <p
          role="alert"
          className={cn(
            "flex gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm",
            "text-amber-800 dark:text-amber-300"
          )}
        >
          <Smartphone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {OTHER_DEVICE}
        </p>
      )}
      {canConfirm && verification && (
        <div
          role="status"
          className={cn(boxClass, "border-primary/50 bg-primary/5")}
        >
          <p className="flex gap-2">
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary"
            />
            {`Verificación de presencia ${verification.number}: escanea el ` +
              "QR que se proyecta en la sala antes de las " +
              formatAssemblyTime(verification.closesAt)}
          </p>
          <Button
            type="button"
            size="sm"
            className="self-start sm:self-auto"
            onClick={() => setScanning(true)}
          >
            <ScanLine data-icon="inline-start" />
            Confirmar presencia
          </Button>
        </div>
      )}
      {pass.voting && pass.device !== "OTHER" && (
        <VoteCard voting={pass.voting} saving={loading} onVote={handleVote} />
      )}
      {verification?.confirmed && (
        <p className="flex items-center gap-2 text-sm text-primary">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {`Confirmaste tu presencia en la verificación ${verification.number}`}
        </p>
      )}
      <RoomQrDialog
        open={scanning}
        assemblyId={pass.assemblyId}
        onOpenChange={setScanning}
        onCode={handleCode}
      />
      <AlertDialog
        open={leaving}
        onOpenChange={(next) => !next && setLeaving(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirarme de la asamblea</AlertDialogTitle>
            <AlertDialogDescription>{LEAVE_MESSAGE}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleLeave} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Me retiro
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
