"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { Button } from "@/components/ui/button"
import { useChunkedUpload } from "@/hooks/use-chunked-upload"
import { cn } from "@/lib/utils"
import {
  DEFAULT_UPLOAD_EXTENSIONS,
  formatFileSize,
  MAX_UPLOAD_MB,
  rejectReason,
  UPLOAD_STATUS_LABELS,
  type FileTypeOption,
  type UploadFileModel,
} from "@/models/upload-model"
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  ImageIcon,
  Pause,
  Play,
  Trash2,
  UploadCloud,
} from "lucide-react"
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react"

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"]

export interface FileUploadProps {
  /** Kinds of document; with options each file shows a selector. */
  fileTypes?: FileTypeOption[]
  maxSizeMB?: number
  maxFiles?: number
  /** With dot and in lower case; also used for the input `accept`. */
  acceptedExtensions?: string[]
  /** Starts each file as soon as it is added (otherwise press Play). */
  autoStart?: boolean
  disabled?: boolean
  /** Called when a file finishes: keep `key` for the document. */
  onFileCompleted?: (fileName: string, type: string, key: string) => void
  /** Called when a file leaves the list. */
  onFileRemoved?: (file: UploadFileModel) => void
  /** Called when the list changes (e.g. to know if something is going on). */
  onFilesChange?: (files: UploadFileModel[]) => void
  className?: string
}

/**
 * D-026: drop zone and list of files sent in parts of 1 MB, with pause,
 * resume, progress and an optional kind per file. The sending lives in
 * useChunkedUpload.
 */
export function FileUpload({
  fileTypes = [],
  maxSizeMB = MAX_UPLOAD_MB,
  maxFiles = 5,
  acceptedExtensions = DEFAULT_UPLOAD_EXTENSIONS,
  autoStart = false,
  disabled = false,
  onFileCompleted,
  onFileRemoved,
  onFilesChange,
  className,
}: FileUploadProps) {
  const {
    files,
    addFiles,
    removeFile,
    startUpload,
    pauseUpload,
    updateFileType,
  } = useChunkedUpload({ onFileCompleted, onFileRemoved })
  const inputRef = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const [dragging, setDragging] = useState(false)
  const [rejected, setRejected] = useState<string[]>([])
  const full = files.length >= maxFiles
  const blocked = disabled || full

  useEffect(() => {
    onFilesChange?.(files)
  }, [files, onFilesChange])

  const accept = (incoming: File[]) => {
    if (blocked) return
    const reasons: string[] = []
    const valid = incoming.filter((file) => {
      const reason = rejectReason(file, acceptedExtensions, maxSizeMB)
      if (reason) reasons.push(reason)
      return reason === null
    })
    const room = maxFiles - files.length
    if (valid.length > room) {
      const limit = maxFiles === 1 ? "un archivo" : `${maxFiles} archivos`
      reasons.push(`Solo puedes adjuntar ${limit}.`)
    }
    setRejected(reasons)

    const ids = addFiles(valid.slice(0, room), fileTypes[0]?.value ?? "default")
    if (autoStart) ids.forEach((id) => void startUpload(id))
  }

  const handleSelect = (event: ChangeEvent<HTMLInputElement>) => {
    accept(Array.from(event.target.files ?? []))
    event.target.value = ""
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    accept(Array.from(event.dataTransfer.files))
  }

  const handleKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    inputRef.current?.click()
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {!full && (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          aria-describedby={hintId}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={handleKey}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "group flex cursor-pointer flex-col items-center gap-2",
            "rounded-xl border-2 border-dashed border-border p-6",
            "text-center transition-colors outline-none",
            "hover:border-primary focus-visible:border-primary",
            "focus-visible:ring-3 focus-visible:ring-ring/30",
            dragging && "border-primary bg-primary/5",
            disabled && "pointer-events-none opacity-50"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            multiple={maxFiles > 1}
            accept={acceptedExtensions.join(",")}
            onChange={handleSelect}
            disabled={disabled}
          />
          <span
            className={cn(
              "rounded-full bg-primary/10 p-2.5 text-primary",
              "transition-transform group-hover:scale-110"
            )}
          >
            <UploadCloud aria-hidden="true" className="size-6" />
          </span>
          <span className="text-sm font-medium">
            Haz clic para elegir o arrastra el archivo aquí
          </span>
          <span id={hintId} className="text-xs text-muted-foreground">
            {acceptedExtensions.join(", ")} · máximo {maxSizeMB} MB
          </span>
        </div>
      )}

      {rejected.length > 0 && (
        <ul
          role="alert"
          className={cn(
            "flex flex-col gap-1 rounded-lg bg-destructive/10 px-3 py-2",
            "text-xs text-destructive"
          )}
        >
          {rejected.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {files.map((item) => (
            <FileRow
              key={item.id}
              item={item}
              fileTypes={fileTypes}
              disabled={disabled}
              onStart={() => void startUpload(item.id)}
              onPause={() => pauseUpload(item.id)}
              onRemove={() => removeFile(item.id)}
              onTypeChange={(type) => updateFileType(item.id, type)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

interface RowProps {
  item: UploadFileModel
  fileTypes: FileTypeOption[]
  disabled: boolean
  onStart: () => void
  onPause: () => void
  onRemove: () => void
  onTypeChange: (type: string) => void
}

function FileRow({
  item,
  fileTypes,
  disabled,
  onStart,
  onPause,
  onRemove,
  onTypeChange,
}: RowProps) {
  const { file, status } = item
  const name = file.name
  const isImage = IMAGE_EXTENSIONS.some((ext) =>
    name.toLowerCase().endsWith(ext)
  )
  const Icon = isImage ? ImageIcon : FileText
  const canStart = ["pending", "paused", "error"].includes(status)
  const typeLabel = fileTypes.find((t) => t.value === item.type)?.label

  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border/70",
        "bg-content p-3"
      )}
    >
      <Icon
        aria-hidden="true"
        className="mt-0.5 size-6 shrink-0 text-muted-foreground"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm">{name}</span>
            <span className="text-xs text-muted-foreground">
              {formatFileSize(file.size)}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {status === "uploading" && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Pausar ${name}`}
                title="Pausar"
                onClick={onPause}
              >
                <Pause aria-hidden="true" />
              </Button>
            )}
            {canStart && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={
                  status === "pending" ? `Subir ${name}` : `Reanudar ${name}`
                }
                title={status === "pending" ? "Subir" : "Reanudar"}
                disabled={disabled}
                onClick={onStart}
              >
                <Play aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Quitar ${name}`}
              title="Quitar"
              disabled={disabled}
              onClick={onRemove}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>

        {fileTypes.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Tipo</span>
            <Select
              value={item.type}
              onValueChange={(value) => value && onTypeChange(value)}
            >
              <SelectTrigger
                size="sm"
                className="w-44"
                aria-label={`Tipo de ${name}`}
                disabled={disabled || status !== "pending"}
              >
                <SelectValue>{typeLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {fileTypes.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs">
            <span
              className={cn(
                "text-muted-foreground",
                status === "error" && "text-destructive",
                status === "completed" && "text-primary"
              )}
            >
              {UPLOAD_STATUS_LABELS[status]}
            </span>
            <span className="tabular-nums">{Math.round(item.progress)} %</span>
          </div>
          <div
            role="progressbar"
            aria-label={`Progreso de ${name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(item.progress)}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn(
                "h-full rounded-full bg-primary transition-[width]",
                status === "error" && "bg-destructive"
              )}
              style={{ width: `${item.progress}%` }}
            />
          </div>
        </div>

        {status === "error" && (
          <p className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle aria-hidden="true" className="size-3" />
            {item.errorMessage ?? "No se pudo subir el archivo."}
          </p>
        )}
        {status === "completed" && (
          <p className="flex items-center gap-1 text-xs text-primary">
            <CheckCircle2 aria-hidden="true" className="size-3" />
            Archivo listo
          </p>
        )}
      </div>
    </li>
  )
}
