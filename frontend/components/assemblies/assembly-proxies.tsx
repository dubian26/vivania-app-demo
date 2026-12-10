"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { AuthButton } from "@/components/common/auth-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { formatCoefficient } from "@/lib/number-format"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"
import {
  PROXY_ORIGIN_LABELS,
  PROXY_STATUS_LABELS,
  type ProxiesModel,
  type ProxyModel,
  type ProxyStatus,
} from "@/models/assembly-files-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Check, FileText, Loader2, Plus, X } from "lucide-react"
import { useState } from "react"
import { ProxyRegisterDialog } from "./proxy-register-dialog"

const TONES: Record<ProxyStatus, string> = {
  PENDING: cn(
    "border-amber-500/40 bg-amber-500/10 text-amber-700",
    "dark:text-amber-400"
  ),
  APPROVED: "border-primary/30 bg-primary/10 text-primary",
  REJECTED: "border-destructive/30 bg-destructive/10 text-destructive",
  REVOKED: "border-border bg-muted text-muted-foreground",
}

const CLOSED_MESSAGE =
  "Los poderes se registran con la asamblea convocada y hasta que " +
  "empiece la deliberación."

const limitText = (max: number | null) =>
  max === null
    ? "El reglamento no limita los poderes por apoderado."
    : `El reglamento permite hasta ${max} ` +
      `${max === 1 ? "poder aprobado" : "poderes aprobados"} por apoderado.`

interface Props {
  proxies: ProxiesModel
}

// F2-08: proxies granted by owners; the administration approves them.
export function AssemblyProxies({ proxies }: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [registerOpen, setRegisterOpen] = useState(false)
  const [rejecting, setRejecting] = useState<ProxyModel | null>(null)
  const busy = loading || isPending
  const { assemblyId, open, availableGrantors } = proxies
  const list = proxies.proxies
  const approved = list.filter((p) => p.status === "APPROVED").length
  const pending = list.filter((p) => p.status === "PENDING").length

  const approve = async (proxy: ProxyModel) => {
    const repo = createAssemblyRepo()
    const result = await run(repo.reviewProxy(assemblyId, proxy.id, "APPROVE"))
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  const download = async (proxy: ProxyModel) => {
    if (!proxy.file) return
    const repo = createAssemblyRepo()
    const blob = await run(repo.downloadProxyFile(assemblyId, proxy.id))
    if (blob) saveFile(blob, proxy.file.name)
  }

  const registerHint = !open
    ? CLOSED_MESSAGE
    : availableGrantors.length === 0
      ? "Todos los propietarios del padrón ya tienen poder"
      : undefined

  return (
    <section
      aria-labelledby="proxies-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="proxies-heading" className="text-base font-semibold">
            Poderes
          </h2>
          <p className="text-xs text-muted-foreground">
            {`${approved} ${approved === 1 ? "aprobado" : "aprobados"}`}
            {" · "}
            {`${pending} ${pending === 1 ? "pendiente" : "pendientes"}`}
          </p>
        </div>
        <AuthButton
          permissionPath="/asambleas/editar"
          description={registerHint}
          type="button"
          size="sm"
          disabled={registerHint !== undefined || busy}
          onClick={() => setRegisterOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Registrar poder
        </AuthButton>
      </div>

      <p
        className={cn(
          "rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
        )}
      >
        {open ? limitText(proxies.maxProxiesPerPerson) : CLOSED_MESSAGE}
      </p>

      {list.length > 0 && (
        <ul
          aria-busy={busy}
          className={cn(
            "flex flex-col divide-y divide-border",
            "rounded-lg border border-border/70 bg-content"
          )}
        >
          {list.map((proxy) => (
            <li
              key={proxy.id}
              className={cn(
                "flex flex-col gap-2 px-3 py-2",
                "sm:flex-row sm:items-start sm:justify-between"
              )}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm">
                  {proxy.grantorName}
                  <span className="text-muted-foreground">
                    {" → "}
                    {proxy.holder.name}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {[
                    proxy.grantorUnits.join(", "),
                    formatCoefficient(proxy.grantorCoefficient),
                    `C.C. ${proxy.holder.document}`,
                    proxy.holder.email,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {PROXY_ORIGIN_LABELS[proxy.origin]}
                </span>
                {proxy.rejectReason && (
                  <span className="text-xs text-destructive">
                    {`Motivo: ${proxy.rejectReason}`}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Badge variant="outline" className={TONES[proxy.status]}>
                  {PROXY_STATUS_LABELS[proxy.status]}
                </Badge>
                {proxy.file && (
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description="Ver poder firmado"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Descargar el poder de ${proxy.grantorName}`}
                    disabled={busy}
                    onClick={() => download(proxy)}
                  >
                    <FileText aria-hidden="true" />
                  </AuthButton>
                )}
                {open && proxy.status === "PENDING" && (
                  <>
                    <AuthButton
                      permissionPath="/asambleas/editar"
                      description="Aprobar"
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Aprobar el poder de ${proxy.grantorName}`}
                      disabled={busy}
                      onClick={() => approve(proxy)}
                    >
                      <Check aria-hidden="true" />
                    </AuthButton>
                    <AuthButton
                      permissionPath="/asambleas/editar"
                      description="Rechazar"
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Rechazar el poder de ${proxy.grantorName}`}
                      disabled={busy}
                      onClick={() => setRejecting(proxy)}
                    >
                      <X aria-hidden="true" />
                    </AuthButton>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProxyRegisterDialog
        open={registerOpen}
        assemblyId={assemblyId}
        grantors={availableGrantors}
        onOpenChange={setRegisterOpen}
        onSaved={() => refresh()}
      />
      <RejectDialog
        assemblyId={assemblyId}
        proxy={rejecting}
        onClose={() => setRejecting(null)}
        onSaved={() => refresh()}
      />
    </section>
  )
}

interface RejectProps {
  assemblyId: string
  proxy: ProxyModel | null
  onClose: () => void
  onSaved: () => void
}

function RejectDialog({ assemblyId, proxy, onClose, onSaved }: RejectProps) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [reason, setReason] = useState("")

  const handleReject = async () => {
    if (!proxy) return
    const repo = createAssemblyRepo()
    const text = reason.trim() || null
    const result = await run(
      repo.reviewProxy(assemblyId, proxy.id, "REJECT", text)
    )
    if (!result) return
    showMessage(result.message)
    setReason("")
    onClose()
    onSaved()
  }

  return (
    <Dialog open={proxy !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rechazar poder</DialogTitle>
          <DialogDescription>
            {`${proxy?.grantorName ?? ""} podrá otorgar un poder nuevo.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="proxy-reason">Motivo (opcional)</Label>
          <Textarea
            id="proxy-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="La firma no coincide con la del propietario"
            maxLength={300}
            rows={2}
            disabled={loading}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleReject}
            disabled={loading}
          >
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            Rechazar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
