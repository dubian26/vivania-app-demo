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

import { AuthButton } from "@/components/common/auth-button"
import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"
import type { AssemblyDocumentModel } from "@/models/assembly-files-model"
import { formatFileSize } from "@/models/upload-model"
import type { AssemblyStatus } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { Download, FileText, Loader2, Paperclip, Trash2 } from "lucide-react"
import { useState } from "react"
import { DocumentUploadDialog } from "./document-upload-dialog"

const EMPTY_MESSAGE =
  "Sin documentos. Adjunta lo que los propietarios deben revisar antes " +
  "de la asamblea, como los estados financieros o el presupuesto."
const FINISHED_HINT = "La asamblea ya finalizó"

interface Props {
  assemblyId: string
  documents: AssemblyDocumentModel[]
  status: AssemblyStatus
}

// F2-07: documents shared with the owners before the assembly.
export function AssemblyDocuments({ assemblyId, documents, status }: Props) {
  const { refresh, isPending } = useRouteTransition()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [removing, setRemoving] = useState<AssemblyDocumentModel | null>(
    null
  )
  const busy = loading || isPending
  const editable = status !== "FINISHED"

  const handleDownload = async (document: AssemblyDocumentModel) => {
    const repo = createAssemblyRepo()
    const blob = await run(repo.downloadDocument(assemblyId, document.id))
    if (blob) saveFile(blob, document.fileName)
  }

  const handleRemove = async () => {
    if (!removing) return
    const repo = createAssemblyRepo()
    const result = await run(repo.deleteDocument(assemblyId, removing.id))
    if (!result) return
    showMessage(result.message)
    setRemoving(null)
    refresh()
  }

  return (
    <section
      aria-labelledby="documents-heading"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="documents-heading" className="text-base font-semibold">
            Documentos de la asamblea
          </h2>
          <p className="text-xs text-muted-foreground">
            {documents.length === 1
              ? "1 documento"
              : `${documents.length} documentos`}
          </p>
        </div>
        <AuthButton
          permissionPath="/asambleas/editar"
          description={editable ? undefined : FINISHED_HINT}
          type="button"
          size="sm"
          disabled={!editable || busy}
          onClick={() => setUploadOpen(true)}
        >
          <Paperclip data-icon="inline-start" />
          Adjuntar
        </AuthButton>
      </div>

      {documents.length === 0 ? (
        <p
          className={cn(
            "rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
          )}
        >
          {EMPTY_MESSAGE}
        </p>
      ) : (
        <ul
          aria-busy={busy}
          className={cn(
            "flex flex-col divide-y divide-border",
            "rounded-lg border border-border/70 bg-content"
          )}
        >
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm">{document.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {document.fileName} · {formatFileSize(document.size)}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Descargar ${document.title}`}
                  title="Descargar"
                  disabled={busy}
                  onClick={() => handleDownload(document)}
                >
                  <Download aria-hidden="true" />
                </Button>
                {editable && (
                  <AuthButton
                    permissionPath="/asambleas/editar"
                    description="Eliminar"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Eliminar ${document.title}`}
                    disabled={busy}
                    onClick={() => setRemoving(document)}
                  >
                    <Trash2 aria-hidden="true" />
                  </AuthButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <DocumentUploadDialog
        open={uploadOpen}
        assemblyId={assemblyId}
        onOpenChange={setUploadOpen}
        onSaved={() => refresh()}
      />

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar documento</AlertDialogTitle>
            <AlertDialogDescription>
              {`Se quitará «${removing?.title ?? ""}» de la asamblea. ` +
                "Los propietarios ya no podrán consultarlo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove} disabled={loading}>
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
