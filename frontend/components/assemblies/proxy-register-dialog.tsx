"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { FileUpload } from "@/components/common/file-upload"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { useUploadedFile } from "@/hooks/use-uploaded-file"
import { formatCoefficient } from "@/lib/number-format"
import type { ProxyGrantorModel } from "@/models/assembly-files-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const grantorLabel = (grantor: ProxyGrantorModel) =>
  `${grantor.fullName} · ${grantor.units.join(", ")} · ` +
  formatCoefficient(grantor.coefficient)

// min-w-0: a fieldset is at least as wide as its content by default.
const FIELDSET_CLASS = "grid min-w-0 gap-3 rounded-xl border border-border p-3"

// The option wraps the units on a second line so a phone shows them whole.
function GrantorOption({ grantor }: { grantor: ProxyGrantorModel }) {
  return (
    <span className="flex min-w-0 flex-col whitespace-normal">
      <span>{grantor.fullName}</span>
      <span className="text-xs font-normal text-muted-foreground">
        {grantor.units.join(", ")} · {formatCoefficient(grantor.coefficient)}
      </span>
    </span>
  )
}

interface Props {
  open: boolean
  assemblyId: string
  /** Owners the administration picks from; without it the signed-in
   * owner grants their own proxy (F2-11). */
  grantors?: ProxyGrantorModel[]
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function ProxyRegisterDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <ProxyRegisterForm onOpenChange={onOpenChange} {...rest} />}
    </Dialog>
  )
}

// F2-08: the administration registers the proxy an owner signed.
// F2-11: without grantors, the owner grants their own proxy.
function ProxyRegisterForm({
  assemblyId,
  grantors,
  onOpenChange,
  onSaved,
}: Omit<Props, "open">) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [grantorId, setGrantorId] = useState("")
  const [name, setName] = useState("")
  const [document, setDocument] = useState("")
  const [email, setEmail] = useState("")
  const upload = useUploadedFile()

  const ownMode = grantors === undefined
  const grantor = grantors?.find((item) => item.userId === grantorId)
  const holder = {
    holderName: name.trim(),
    holderDocument: document.trim(),
    holderEmail: email.trim(),
  }
  const isValid =
    (ownMode || grantor !== undefined) &&
    holder.holderName.length >= 5 &&
    /^\d{5,12}$/.test(holder.holderDocument) &&
    EMAIL_PATTERN.test(holder.holderEmail)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid) return
    const repo = createAssemblyRepo()
    const result = await run(
      ownMode
        ? repo.grantProxy(assemblyId, holder, upload.key)
        : repo.registerProxy(assemblyId, grantorId, holder, upload.key)
    )
    if (!result) return
    upload.markUsed()
    showMessage(result.message)
    onOpenChange(false)
    onSaved()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      {/* minmax(0,1fr): a long owner name must not widen the dialog on a
          phone; the select truncates it instead. */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-[minmax(0,1fr)] gap-4"
      >
        <DialogHeader>
          <DialogTitle>
            {ownMode ? "Otorgar poder" : "Registrar poder"}
          </DialogTitle>
          <DialogDescription>
            {ownMode
              ? "Tu apoderado puede ser cualquier persona. La " +
                "administración revisa el poder antes de la asamblea."
              : "El apoderado puede ser cualquier persona. El poder " +
                "queda pendiente hasta que lo apruebes."}
          </DialogDescription>
        </DialogHeader>

        {grantors && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="proxy-grantor">Propietario que otorga</Label>
            <Select
              value={grantorId}
              onValueChange={(value) => value && setGrantorId(value)}
            >
              <SelectTrigger
                id="proxy-grantor"
                className="w-full"
                disabled={loading}
              >
                <SelectValue placeholder="Elige un propietario">
                  {grantor ? (
                    <span className="min-w-0 truncate">
                      {grantorLabel(grantor)}
                    </span>
                  ) : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {grantors.map((item) => (
                  <SelectItem key={item.userId} value={item.userId}>
                    <GrantorOption grantor={item} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <fieldset className={FIELDSET_CLASS}>
          <legend className="px-1 text-sm font-medium">Apoderado</legend>
          <div className="flex flex-col gap-2">
            <Label htmlFor="proxy-name">Nombre completo</Label>
            <Input
              id="proxy-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={101}
              autoComplete="off"
              disabled={loading}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="proxy-document">Cédula</Label>
              <Input
                id="proxy-document"
                value={document}
                onChange={(e) =>
                  setDocument(e.target.value.replace(/\D/g, ""))
                }
                inputMode="numeric"
                maxLength={12}
                autoComplete="off"
                disabled={loading}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="proxy-email">Correo</Label>
              <Input
                id="proxy-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={100}
                autoComplete="off"
                disabled={loading}
                required
              />
            </div>
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Poder firmado (opcional)</span>
          <FileUpload {...upload.bind} disabled={loading} />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={loading || upload.uploading || !isValid}
          >
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            {ownMode ? "Otorgar" : "Registrar"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
