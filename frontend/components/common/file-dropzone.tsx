"use client"

import { cn } from "@/lib/utils"
import { UploadCloud, type LucideIcon } from "lucide-react"
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react"

export interface FileDropzoneProps {
  /** Extensions with dot, for the input `accept`. */
  accept: string[]
  multiple?: boolean
  disabled?: boolean
  /** Main text; by default asks to choose or drop the file. */
  label?: ReactNode
  /** Second line, e.g. formats and limits. */
  hint: ReactNode
  icon?: LucideIcon
  onFiles: (files: File[]) => void
  className?: string
}

/**
 * Click or drag-and-drop area shared by FileUpload and the screens that
 * read the file in the browser (e.g. the units CSV). It only hands over
 * the chosen files; each caller validates them.
 */
export function FileDropzone({
  accept,
  multiple = false,
  disabled = false,
  label = "Haz clic para elegir o arrastra el archivo aquí",
  hint,
  icon: Icon = UploadCloud,
  onFiles,
  className,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const [dragging, setDragging] = useState(false)

  const handleSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    if (files.length > 0) onFiles(files)
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1))
  }

  const handleKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return
    event.preventDefault()
    inputRef.current?.click()
  }

  return (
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
        disabled && "pointer-events-none opacity-50",
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        aria-label={typeof label === "string" ? label : undefined}
        multiple={multiple}
        accept={accept.join(",")}
        onChange={handleSelect}
        disabled={disabled}
      />
      <span
        className={cn(
          "rounded-full bg-primary/10 p-2.5 text-primary",
          "transition-transform group-hover:scale-110"
        )}
      >
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <span className="text-sm font-medium">{label}</span>
      <span id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </span>
    </div>
  )
}
