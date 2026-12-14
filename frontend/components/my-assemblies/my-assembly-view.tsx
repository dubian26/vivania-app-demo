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
  AssemblySchedule,
  assemblyLabel,
} from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { ProxyRegisterDialog } from "@/components/assemblies/proxy-register-dialog"
import { Title } from "@/components/common/title"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { formatAssemblyTime } from "@/lib/assembly-schedule"
import { formatCoefficient } from "@/lib/number-format"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"
import {
  PROXY_ORIGIN_LABELS,
  PROXY_STATUS_LABELS,
} from "@/models/assembly-files-model"
import { NO_QR_TEXT, type MyAssemblyModel } from "@/models/my-assembly-model"
import { UNIT_TYPE_LABELS } from "@/models/unit-model"
import { formatFileSize } from "@/models/upload-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  ArrowLeft,
  DoorOpen,
  Download,
  FileText,
  ListOrdered,
  Loader2,
  LogOut,
  QrCode,
  Signature,
  Vote,
} from "lucide-react"
import Link from "next/link"
import { useState, type ReactNode } from "react"
import { AttendeeQr } from "./attendee-qr"

type Unit = MyAssemblyModel["units"][number]

const unitName = (unit: Unit) => {
  const name = `${UNIT_TYPE_LABELS[unit.type]} ${unit.number}`
  return unit.tower ? `${name} · ${unit.tower}` : name
}

const REVOKE_MESSAGE =
  "Tu apoderado deja de representarte y vuelves a votar tú mismo. " +
  "Puedes otorgar un poder nuevo mientras la asamblea esté convocada."

function Section({
  id,
  title,
  icon,
  action,
  children,
}: {
  id: string
  title: string
  icon: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border border-border",
        "bg-card p-3 sm:p-4"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id={id}
          className={cn(
            "flex items-center gap-2 text-base font-semibold",
            "[&_svg]:size-4 [&_svg]:text-primary"
          )}
        >
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const LEAVE_MESSAGE =
  "Tu coeficiente deja de contar para el quórum y no podrás votar. Si " +
  "vuelves, pasa por la mesa de registro."

// F3-05 (D-031): registration at the desk and «Me retiro».
function Presence({ data }: { data: MyAssemblyModel }) {
  const { refresh } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [open, setOpen] = useState(false)
  const presence = data.presence
  if (!presence) return null

  const handleLeave = async () => {
    const result = await run(createAssemblyRepo().leaveMyAssembly(data.id))
    if (!result) return
    showMessage(result.message)
    setOpen(false)
    refresh()
  }

  const text = presence.leftAt
    ? `Saliste a las ${formatAssemblyTime(presence.leftAt)}; si vuelves, ` +
      "pasa por la mesa de registro."
    : "Estás registrada en la asamblea desde las " +
      formatAssemblyTime(presence.registeredAt)
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border/70 p-3",
        "text-sm sm:flex-row sm:items-center sm:justify-between"
      )}
    >
      <p className="text-muted-foreground">{text}</p>
      {data.canLeave && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start sm:self-auto"
          onClick={() => setOpen(true)}
        >
          <LogOut data-icon="inline-start" />
          Me retiro
        </Button>
      )}
      <AlertDialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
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

function QrSection({ data }: { data: MyAssemblyModel }) {
  return (
    <Section id="qr-heading" title="Mi código QR" icon={<QrCode />}>
      <Presence data={data} />
      {data.qr ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <AttendeeQr token={data.qr.token} />
          <p className="max-w-sm text-sm text-muted-foreground">
            Muéstralo en la mesa de registro el día de la asamblea. Es personal
            y solo sirve para esta asamblea.
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {data.noQrReason
            ? NO_QR_TEXT[data.noQrReason]
            : "No tienes código para esta asamblea."}
        </p>
      )}
    </Section>
  )
}

function UnitsSection({ data }: { data: MyAssemblyModel }) {
  if (data.units.length === 0) return null
  return (
    <Section id="units-heading" title="Mis unidades" icon={<DoorOpen />}>
      <ul className="flex flex-col divide-y divide-border text-sm">
        {data.units.map((unit) => (
          <li
            key={`${unit.type}-${unit.tower}-${unit.number}`}
            className="flex items-center justify-between gap-2 py-1.5"
          >
            <span>{unitName(unit)}</span>
            <span className="text-muted-foreground tabular-nums">
              {formatCoefficient(unit.coefficient)}
            </span>
          </li>
        ))}
      </ul>
      <p
        className={cn(
          "flex items-center justify-between gap-2 border-t border-border",
          "pt-2 text-sm font-semibold"
        )}
      >
        <span>Coeficiente total</span>
        <span className="tabular-nums">
          {formatCoefficient(data.coefficient)}
        </span>
      </p>
    </Section>
  )
}

function GrantedProxySection({ data }: { data: MyAssemblyModel }) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [grantOpen, setGrantOpen] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const proxy = data.grantedProxy
  const busy = loading || isPending

  if (data.units.length === 0) return null

  const handleRevoke = async () => {
    const repo = createAssemblyRepo()
    const result = await run(repo.revokeProxy(data.id))
    if (!result) return
    showMessage(result.message)
    setRevokeOpen(false)
    refresh()
  }

  const action = !data.proxiesOpen ? undefined : proxy ? (
    <Button
      variant="outline"
      size="sm"
      onClick={() => setRevokeOpen(true)}
      disabled={busy}
    >
      Revocar poder
    </Button>
  ) : (
    <Button size="sm" onClick={() => setGrantOpen(true)} disabled={busy}>
      Otorgar poder
    </Button>
  )

  return (
    <Section
      id="granted-heading"
      title="Mi poder"
      icon={<Signature />}
      action={action}
    >
      {proxy ? (
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{proxy.holderName}</span>
            <Badge
              variant={proxy.status === "APPROVED" ? "default" : "secondary"}
            >
              {PROXY_STATUS_LABELS[proxy.status]}
            </Badge>
          </div>
          <span className="break-all text-muted-foreground">
            {proxy.holderEmail}
          </span>
          <span className="text-xs text-muted-foreground">
            {PROXY_ORIGIN_LABELS[proxy.origin]}
          </span>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {data.proxiesOpen
            ? "Si no puedes asistir, otorga un poder a otra persona para " +
              "que te represente y vote por ti."
            : "Ya no se reciben poderes para esta asamblea."}
        </p>
      )}

      <ProxyRegisterDialog
        open={grantOpen}
        assemblyId={data.id}
        onOpenChange={setGrantOpen}
        onSaved={refresh}
      />

      <AlertDialog
        open={revokeOpen}
        onOpenChange={(open) => !open && setRevokeOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revocar poder</AlertDialogTitle>
            <AlertDialogDescription>{REVOKE_MESSAGE}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRevoke} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Revocar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  )
}

function HeldProxiesSection({ data }: { data: MyAssemblyModel }) {
  if (data.heldProxies.length === 0) return null
  return (
    <Section
      id="held-heading"
      title="Poderes que me otorgaron"
      icon={<Signature />}
    >
      <ul className="flex flex-col divide-y divide-border text-sm">
        {data.heldProxies.map((proxy) => (
          <li key={proxy.id} className="flex flex-col gap-0.5 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{proxy.grantorName}</span>
              <Badge
                variant={proxy.status === "APPROVED" ? "default" : "secondary"}
              >
                {PROXY_STATUS_LABELS[proxy.status]}
              </Badge>
            </div>
            <span className="text-muted-foreground">
              {proxy.units.join(", ")} · {formatCoefficient(proxy.coefficient)}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function AgendaSection({ data }: { data: MyAssemblyModel }) {
  return (
    <Section id="agenda-heading" title="Orden del día" icon={<ListOrdered />}>
      {data.agenda.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          La administración aún no publica el orden del día.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5 text-sm">
          {data.agenda.map((item) => (
            <li key={item.position} className="flex items-start gap-2">
              <span
                className={cn(
                  "w-5 shrink-0 text-right text-muted-foreground",
                  "tabular-nums"
                )}
              >
                {item.position}.
              </span>
              <span className="min-w-0 flex-1">{item.title}</span>
              {item.voted && (
                <Badge variant="outline" className="shrink-0 gap-1">
                  <Vote aria-hidden="true" />
                  Se vota
                </Badge>
              )}
            </li>
          ))}
        </ol>
      )}
    </Section>
  )
}

function DocumentsSection({ data }: { data: MyAssemblyModel }) {
  const { run, loading } = useAsync()
  if (data.documents.length === 0) return null

  const handleDownload = async (doc: MyAssemblyModel["documents"][number]) => {
    const repo = createAssemblyRepo()
    const blob = await run(repo.downloadMyDocument(data.id, doc.id))
    if (blob) saveFile(blob, doc.fileName)
  }

  return (
    <Section id="docs-heading" title="Documentos" icon={<FileText />}>
      <ul className="flex flex-col divide-y divide-border text-sm">
        {data.documents.map((doc) => (
          <li
            key={doc.id}
            className="flex items-center justify-between gap-2 py-1.5"
          >
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{doc.title}</span>
              <span className="truncate text-xs text-muted-foreground">
                {doc.fileName} · {formatFileSize(doc.size)}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => handleDownload(doc)}
              disabled={loading}
              aria-label={`Descargar ${doc.title}`}
            >
              <Download />
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// F2-11: what an owner or proxy holder sees of one assembly on their
// phone: the QR first, then units, proxies, agenda and documents.
export function MyAssemblyView({ data }: { data: MyAssemblyModel }) {
  return (
    <div className="flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link
          href="/mis-asambleas"
          className={cn(
            "flex items-center gap-1 self-start text-sm",
            "text-muted-foreground hover:text-foreground"
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Mis asambleas
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Title className="mb-0">{assemblyLabel(data)}</Title>
          <AssemblyStatusBadge status={data.status} />
        </div>
        <p className="text-sm font-medium">{data.condominiumName}</p>
        <AssemblySchedule assembly={data} />
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <QrSection data={data} />
          <GrantedProxySection data={data} />
          <HeldProxiesSection data={data} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <UnitsSection data={data} />
          <AgendaSection data={data} />
          <DocumentsSection data={data} />
        </div>
      </div>
    </div>
  )
}
