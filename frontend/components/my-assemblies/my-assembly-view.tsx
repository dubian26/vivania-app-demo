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
import { PassPanel } from "@/components/presence/pass-panel"
import { ProxyRegisterDialog } from "@/components/assemblies/proxy-register-dialog"
import { Title } from "@/components/common/title"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { formatCoefficient } from "@/lib/number-format"
import { formatMinutesTime, minutesFileName } from "@/lib/minutes-review"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"
import {
  PROXY_ORIGIN_LABELS,
  PROXY_STATUS_LABELS,
} from "@/models/assembly-files-model"
import { NO_QR_TEXT, type MyAssemblyModel } from "@/models/my-assembly-model"
import { SIGNER_ROLE_LABELS } from "@/models/minutes-model"
import type { AssemblyStatus } from "@/models/assembly-model"
import { UNIT_TYPE_LABELS } from "@/models/unit-model"
import { formatFileSize } from "@/models/upload-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import {
  ArrowLeft,
  CheckCircle2,
  DoorOpen,
  Download,
  FileSignature,
  FileText,
  ListOrdered,
  Loader2,
  QrCode,
  Signature,
  Vote,
} from "lucide-react"
import Link from "next/link"
import { useState, type ReactNode } from "react"
import { AttendeeQr } from "./attendee-qr"

// F3-13 (D-032): the pass works on the phone while the desk is open.
const DESK_OPEN: AssemblyStatus[] = ["REGISTRATION", "IN_PROGRESS", "SUSPENDED"]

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

function QrSection({ data }: { data: MyAssemblyModel }) {
  return (
    <Section id="qr-heading" title="Mi código QR" icon={<QrCode />}>
      {data.qr && DESK_OPEN.includes(data.status) && (
        <PassPanel token={data.qr.token} />
      )}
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

const APPROVE_MESSAGE =
  "Al aprobar confirmas que el acta refleja lo ocurrido en la asamblea. " +
  "Cuando todos los firmantes aprueben, se publica a los propietarios."

// F4-02/F4-03 (D-041): the published minutes, or the draft a signer
// reviews and approves.
function MinutesSection({ data }: { data: MyAssemblyModel }) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const { refresh } = useRouteTransition()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { minutes } = data
  if (data.status !== "FINISHED") return null
  const reviewing = minutes.inReview && minutes.role !== null

  const handleDownload = async () => {
    const repo = createAssemblyRepo()
    const blob = await run(repo.downloadMyMinutes(data.id))
    if (blob) saveFile(blob, minutesFileName(data.scheduledAt))
  }

  const handleApprove = async () => {
    const repo = createAssemblyRepo()
    const result = await run(repo.approveMyMinutes(data.id))
    if (!result) return
    showMessage(result.message)
    setConfirmOpen(false)
    refresh()
  }

  let text = "El acta aparecerá aquí cuando esté aprobada."
  if (minutes.published) text = "El acta está aprobada."
  else if (reviewing && minutes.approvedAt) {
    text =
      `Aprobaste el acta el ${formatMinutesTime(minutes.approvedAt)}. ` +
      "Faltan los demás firmantes."
  } else if (reviewing && minutes.role) {
    const role = SIGNER_ROLE_LABELS[minutes.role].toLowerCase()
    text = `Te eligieron ${role}. Revisa el borrador y apruébalo.`
  }

  return (
    <Section id="minutes-heading" title="Acta" icon={<FileSignature />}>
      <p className="text-sm text-muted-foreground">{text}</p>
      {(minutes.published || reviewing) && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={minutes.published ? "default" : "outline"}
            className="h-11 gap-2 rounded-2xl px-4 text-base"
            onClick={handleDownload}
            disabled={loading}
          >
            <Download aria-hidden="true" />
            {minutes.published ? "Descargar acta" : "Ver borrador"}
          </Button>
          {reviewing && !minutes.approvedAt && (
            <Button
              className="h-11 gap-2 rounded-2xl px-4 text-base"
              onClick={() => setConfirmOpen(true)}
              disabled={loading}
            >
              <CheckCircle2 aria-hidden="true" />
              Aprobar acta
            </Button>
          )}
        </div>
      )}
      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => !open && setConfirmOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Aprobar acta</AlertDialogTitle>
            <AlertDialogDescription>{APPROVE_MESSAGE}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleApprove} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Aprobar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
          <MinutesSection data={data} />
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
