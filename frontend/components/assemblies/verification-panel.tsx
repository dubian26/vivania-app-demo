"use client"

import { AuthButton } from "@/components/common/auth-button"
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { useConductView } from "@/contexts/conduct-view"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import type { AssemblyStatus } from "@/models/assembly-model"
import {
  verifyUrl,
  type VerificationCodeModel,
  type VerificationModel,
  type VerificationsModel,
} from "@/models/presence-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  CircleStop,
  Loader2,
  ScanQrCode,
  UserCheck,
  UserX,
  type LucideIcon,
} from "lucide-react"
import QRCode from "qrcode"
import { useCallback, useEffect, useState } from "react"

/** How often the room QR asks for its code and the confirmations. */
export const CODE_POLL_MS = 2000

const PERMISSION = "/asambleas/conducir"

const percent = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

const remaining = (closesAt: string, now: number) => {
  const seconds = Math.max(0, Math.ceil((Date.parse(closesAt) - now) / 1000))
  const s = String(seconds % 60).padStart(2, "0")
  return `${Math.floor(seconds / 60)}:${s}`
}

function resultText(v: VerificationModel) {
  const parts = [count(v.confirmed, "confirmó", "confirmaron")]
  if (v.result) {
    parts.push(count(v.result.absent, "quedó ausente", "quedaron ausentes"))
    parts.push(`${percent(v.result.presentPercent)} presente`)
  }
  return parts.join(" · ")
}

// F3-06 (D-032): the rotating room QR while a verification is open.
// `large` is the projected one (F3-11).
export function RoomQr({
  assemblyId,
  current,
  onEnd,
  large = false,
}: {
  assemblyId: string
  current: VerificationModel
  onEnd: () => void
  large?: boolean
}) {
  const [code, setCode] = useState<VerificationCodeModel | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const next = await createAssemblyRepo().getVerificationCode(assemblyId)
        if (active && next) setCode(next)
      } catch {
        // Closed or offline: the page refresh tells which.
      }
    }
    const first = setTimeout(() => void load(), 0)
    const timer = setInterval(() => void load(), CODE_POLL_MS)
    const clock = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(timer)
      clearInterval(clock)
    }
  }, [assemblyId])

  const value = code && verifyUrl(window.location.origin, assemblyId, code.code)
  useEffect(() => {
    if (!value) return
    let active = true
    QRCode.toDataURL(value, { margin: 1, width: 480 })
      .then((url) => active && setImage(url))
      .catch(() => active && setImage(null))
    return () => {
      active = false
    }
  }, [value])

  const ended = now >= Date.parse(current.closesAt)
  useEffect(() => {
    if (ended) onEnd()
  }, [ended, onEnd])

  const { simple } = useConductView()
  const confirmed = code?.confirmed ?? current.confirmed
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div
        className={cn(
          "flex aspect-square w-full items-center justify-center",
          "rounded-xl bg-white p-3 shadow-sm ring-1 ring-border",
          large ? "max-w-[min(52vh,32rem)]" : "max-w-80"
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt="Código QR de la sala para confirmar presencia"
            className="size-full"
          />
        ) : (
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        )}
      </div>
      <p
        className={cn(
          "font-semibold tabular-nums",
          large ? "text-5xl" : "text-2xl"
        )}
        aria-live="off"
      >
        {remaining(current.closesAt, now)}
      </p>
      {simple && !large ? (
        <p
          aria-live="polite"
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          <UserCheck aria-hidden="true" className="size-4 text-primary" />
          {count(confirmed, "confirmó", "confirmaron")}
        </p>
      ) : (
        <p
          className={cn(
            "text-muted-foreground",
            large ? "max-w-xl text-xl" : "text-sm"
          )}
          aria-live="polite"
        >
          {count(confirmed, "persona confirmó", "personas confirmaron")}. El
          código cambia cada 20 segundos: escanéalo desde «Mis asambleas» o tu
          pase.
        </p>
      )}
    </div>
  )
}

interface Props {
  assemblyId: string
  status: AssemblyStatus
  verifications: VerificationsModel
}

/**
 * F3-06/F3-07/F3-14 (D-032): presence checks. Whoever does not confirm
 * within 2 minutes stops counting for the quorum until confirming in
 * the next one or passing by the desk.
 */
export function VerificationPanel({
  assemblyId,
  status,
  verifications,
}: Props) {
  const { refresh } = useRouteTransition()
  const { showMessage } = useAppContext()
  const { run, loading } = useAsync()
  const { simple } = useConductView()
  const current = verifications.current

  const handleOpen = async () => {
    const result = await run(createAssemblyRepo().openVerification(assemblyId))
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  const handleClose = async () => {
    if (!current) return
    const result = await run(
      createAssemblyRepo().closeVerification(assemblyId, current.id)
    )
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  // The server closes it on the next read once the 2 minutes end.
  const handleEnd = useCallback(() => {
    void createAssemblyRepo()
      .listVerifications(assemblyId)
      .catch(() => undefined)
      .finally(refresh)
  }, [assemblyId, refresh])

  if (status === "DRAFT" || status === "CONVENED") return null
  if (status === "REGISTRATION" && verifications.history.length === 0) {
    return null
  }

  return (
    <section
      aria-labelledby="verification-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="verification-heading"
          className={cn(
            "flex items-center gap-2 text-base font-semibold",
            "[&_svg]:size-4 [&_svg]:text-primary"
          )}
        >
          <ScanQrCode aria-hidden="true" />
          Verificación de presencia
        </h2>
        {current ? (
          <AuthButton
            permissionPath={PERMISSION}
            variant="outline"
            size="lg"
            className="[&_svg]:size-5!"
            disabled={loading}
            onClick={handleClose}
          >
            {loading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <CircleStop data-icon="inline-start" />
            )}
            Cerrar verificación
          </AuthButton>
        ) : (
          status === "IN_PROGRESS" && (
            <AuthButton
              permissionPath={PERMISSION}
              size="lg"
              className="[&_svg]:size-5!"
              disabled={loading}
              onClick={handleOpen}
            >
              {loading ? (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              ) : (
                <ScanQrCode data-icon="inline-start" />
              )}
              Verificar presencia
            </AuthButton>
          )
        )}
      </div>
      {current ? (
        <RoomQr assemblyId={assemblyId} current={current} onEnd={handleEnd} />
      ) : (
        status === "IN_PROGRESS" &&
        !simple && (
          <p className="text-sm text-muted-foreground">
            Proyecta un QR que cambia cada 20 segundos. Los asistentes tienen 2
            minutos para escanearlo desde su celular; quien no confirme deja de
            contar para el quórum hasta que confirme en la siguiente o pase por
            la mesa.
          </p>
        )
      )}
      {verifications.history.length > 0 && (
        <ol className="flex flex-col divide-y divide-border text-sm">
          {verifications.history.map((v) => (
            <li
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <div className="flex flex-col">
                <span className="font-medium">
                  {`Verificación ${v.number} · ` +
                    formatAssemblyTime(v.openedAt)}
                </span>
                {simple ? (
                  <VerificationFigures verification={v} />
                ) : (
                  <span className="text-muted-foreground">{resultText(v)}</span>
                )}
              </div>
              {v.result && (
                <Badge
                  variant="outline"
                  className={cn(
                    v.result.reached
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-amber-500/40 bg-amber-500/10 " +
                          "text-amber-800 dark:text-amber-300"
                  )}
                >
                  {v.result.reached ? "Hay quórum" : "Sin quórum"}
                </Badge>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

// D-037: confirmed and absent people as icons with their number.
function VerificationFigures({
  verification,
}: {
  verification: VerificationModel
}) {
  const figures: { icon: LucideIcon; value: number; label: string }[] = [
    {
      icon: UserCheck,
      value: verification.confirmed,
      label: count(verification.confirmed, "confirmó", "confirmaron"),
    },
  ]
  const result = verification.result
  if (result) {
    figures.push({
      icon: UserX,
      value: result.absent,
      label: count(result.absent, "quedó ausente", "quedaron ausentes"),
    })
  }
  return (
    <ul className="flex items-center gap-3 text-muted-foreground">
      {figures.map((figure) => {
        const Icon = figure.icon
        return (
          <li
            key={figure.label}
            title={figure.label}
            className="flex items-center gap-1 tabular-nums"
          >
            <Icon aria-hidden="true" className="size-4" />
            <span aria-hidden="true">{figure.value}</span>
            <span className="sr-only">{figure.label}</span>
          </li>
        )
      })}
      {result && (
        <li className="tabular-nums">
          {`${percent(result.presentPercent)}`}
          <span className="sr-only"> presente</span>
        </li>
      )}
    </ul>
  )
}
