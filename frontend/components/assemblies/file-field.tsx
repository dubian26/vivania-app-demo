"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  MAX_UPLOAD_MB,
  UPLOAD_ACCEPT,
  uploadProblem,
} from "@/models/assembly-files-model"

interface Props {
  id: string
  label: string
  file: File | null
  disabled?: boolean
  required?: boolean
  onChange: (file: File | null) => void
}

// F2-07/F2-08: a PDF, JPG or PNG file, checked before it is sent.
export function FileField({
  id,
  label,
  file,
  disabled,
  required,
  onChange,
}: Props) {
  const problem = file ? uploadProblem(file) : null
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="file"
        accept={UPLOAD_ACCEPT}
        disabled={disabled}
        required={required}
        aria-invalid={problem !== null}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      <p
        className={
          problem ? "text-xs text-destructive" : "text-xs text-muted-foreground"
        }
      >
        {problem ?? `PDF, JPG o PNG de hasta ${MAX_UPLOAD_MB} MB.`}
      </p>
    </div>
  )
}
