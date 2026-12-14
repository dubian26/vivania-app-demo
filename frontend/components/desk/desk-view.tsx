"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AuthButton } from "@/components/common/auth-button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { tokenFromQr } from "@/lib/desk-qr"
import { cn } from "@/lib/utils"
import type {
  DeskCandidateModel,
  DeskInputModel,
  DeskPreviewModel,
} from "@/models/desk-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2, RefreshCw, Search } from "lucide-react"
import { useState, type FormEvent } from "react"
import { CheckInDialog, type DeskMove } from "./check-in-dialog"
import { QrScanner } from "./qr-scanner"

const NOT_A_PASS =
  "Ese código no es un QR de asistencia de Vivania. Pide el QR de «Mis " +
  "asambleas» o del correo del poder."

interface Props {
  assemblyId: string
  open: boolean
}

/**
 * F3-01/F3-02 (D-030): the operator scans the personal QR or searches by
 * unit, name or document, reviews and registers.
 */
export function DeskView({ assemblyId, open }: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { showMessage, showError } = useAppContext()
  const lookup = useAsync()
  const saving = useAsync()
  const searching = useAsync()
  const [input, setInput] = useState<DeskInputModel | null>(null)
  const [preview, setPreview] = useState<DeskPreviewModel | null>(null)
  const [q, setQ] = useState("")
  const [results, setResults] = useState<DeskCandidateModel[] | null>(null)

  const review = async (next: DeskInputModel) => {
    setInput(next)
    const repo = createAssemblyRepo()
    const result = await lookup.run(repo.previewCheckIn(assemblyId, next))
    if (result) setPreview(result)
    else setInput(null)
  }

  const handleScan = (text: string) => {
    const token = tokenFromQr(text)
    if (!token) {
      showError(new Error(NOT_A_PASS))
      // Let the camera read again after the message.
      setTimeout(() => setInput(null), 1500)
      setInput({ token: "" })
      return
    }
    void review({ token })
  }

  const close = () => {
    setPreview(null)
    setInput(null)
  }

  const confirm = async () => {
    if (!input) return
    const repo = createAssemblyRepo()
    const result = await saving.run(repo.registerAttendee(assemblyId, input))
    if (!result) return
    showMessage(result.message)
    close()
    setResults(null)
    setQ("")
    refresh()
  }

  // F3-05: exit or return of the person in the dialog.
  const move = async (kind: DeskMove) => {
    const attendeeId = preview?.registered?.attendeeId
    if (!attendeeId) return
    const repo = createAssemblyRepo()
    const result = await saving.run(
      kind === "release"
        ? repo.releaseDevice(assemblyId, attendeeId)
        : repo.moveAttendee(assemblyId, attendeeId, kind)
    )
    if (!result) return
    showMessage(result.message)
    close()
    setResults(null)
    setQ("")
    refresh()
  }

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault()
    if (q.trim().length < 2) return
    const repo = createAssemblyRepo()
    const found = await searching.run(repo.searchDesk(assemblyId, q.trim()))
    if (found) setResults(found)
  }

  if (!open) {
    return (
      <p className="rounded-xl border border-border bg-card p-3 text-sm">
        La mesa se abre cuando el moderador abre el registro de asistencia.
        También funciona con la asamblea en curso o suspendida, para quien
        llega tarde.
      </p>
    )
  }

  return (
    <>
      <section
        aria-labelledby="desk-scan-heading"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 id="desk-scan-heading" className="text-base font-semibold">
              Escanear QR
            </h2>
            <p className="text-xs text-muted-foreground">
              Apunta la cámara al QR personal del asistente.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Actualizar registrados"
            disabled={isPending}
            onClick={() => refresh()}
          >
            <RefreshCw aria-hidden="true" />
          </Button>
        </div>
        <QrScanner paused={input !== null} onScan={handleScan} />
        {lookup.loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            Verificando el código…
          </p>
        )}
      </section>

      <section
        aria-labelledby="desk-search-heading"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
        )}
      >
        <div className="flex flex-col gap-0.5">
          <h2 id="desk-search-heading" className="text-base font-semibold">
            Registro manual
          </h2>
          <p className="text-xs text-muted-foreground">
            Solo si el QR no carga. Busca por unidad (1-502), nombre o
            cédula del apoderado. Queda constancia de quién lo registró.
            Para una salida, escanea el QR o busca a la persona.
          </p>
        </div>
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Unidad, nombre o cédula"
            aria-label="Buscar asistente"
            enterKeyHint="search"
          />
          <AuthButton
            permissionPath="/asambleas/mesa"
            type="submit"
            variant="outline"
            disabled={searching.loading || q.trim().length < 2}
          >
            {searching.loading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Search data-icon="inline-start" />
            )}
            Buscar
          </AuthButton>
        </form>
        {results && results.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No hay propietarios ni apoderados que coincidan.
          </p>
        )}
        {results && results.length > 0 && (
          <ul className="flex flex-col gap-2">
            {results.map((candidate) => (
              <li
                key={candidate.subject}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg",
                  "border border-border/70 bg-content p-2.5"
                )}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium break-words">
                    {candidate.fullName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {candidate.detail}
                  </span>
                  {candidate.registered && (
                    <span className="text-xs text-primary">Registrada</span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={lookup.loading}
                  onClick={() => void review({ subject: candidate.subject })}
                >
                  Revisar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CheckInDialog
        preview={preview}
        saving={saving.loading}
        onConfirm={confirm}
        onMove={move}
        onClose={close}
      />
    </>
  )
}
