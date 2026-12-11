"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { FileUpload } from "@/components/common/file-upload"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { useUploadedFile } from "@/hooks/use-uploaded-file"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Loader2 } from "lucide-react"
import { useState, type FormEvent } from "react"

interface Props {
  open: boolean
  assemblyId: string
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function DocumentUploadDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <DocumentUploadForm onOpenChange={onOpenChange} {...rest} />}
    </Dialog>
  )
}

function DocumentUploadForm({
  assemblyId,
  onOpenChange,
  onSaved,
}: Omit<Props, "open">) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [title, setTitle] = useState("")
  const upload = useUploadedFile()

  const trimmed = title.trim()
  const isValid = trimmed.length >= 3 && upload.key !== null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (loading || !isValid || !upload.key) return
    const repo = createAssemblyRepo()
    const result = await run(
      repo.addDocument(assemblyId, trimmed, upload.key)
    )
    if (!result) return
    upload.markUsed()
    showMessage(result.message)
    onOpenChange(false)
    onSaved()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle>Adjuntar documento</DialogTitle>
          <DialogDescription>
            Los propietarios lo consultan en Vivania y la convocatoria por
            correo lista su título.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="document-title">Título</Label>
          <Input
            id="document-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Estados financieros 2026"
            maxLength={150}
            autoComplete="off"
            disabled={loading}
            required
          />
        </div>
        <FileUpload {...upload.bind} disabled={loading} />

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
            Adjuntar
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
