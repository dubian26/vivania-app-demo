// D-026: files sent by the FileUpload component in parts of 1 MB.
export const UPLOAD_CHUNK_BYTES = 1024 * 1024
export const MAX_UPLOAD_MB = 10
export const DEFAULT_UPLOAD_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"]

export type UploadStatus =
  "pending" | "uploading" | "paused" | "error" | "completed"

export const UPLOAD_STATUS_LABELS: Record<UploadStatus, string> = {
  pending: "Pendiente",
  uploading: "Subiendo…",
  paused: "En pausa",
  error: "Error de carga",
  completed: "Completado",
}

export interface FileTypeOption {
  label: string
  value: string
}

/** A file of the FileUpload list. */
export interface UploadFileModel {
  id: string
  file: File
  /** 0 to 100. */
  progress: number
  status: UploadStatus
  /** Value of the chosen FileTypeOption, "default" without options. */
  type: string
  uploadedBytes: number
  /** Key to send with the document or proxy once completed. */
  key: string | null
  errorMessage?: string
}

export interface UploadChunkModel {
  file: Blob
  fileName: string
  start: number
  total: number
  type: string
}

export interface UploadChunkResult {
  fileName: string
  uploadedBytes: number
  total: number
  complete: boolean
  key: string | null
  type: string
}

export interface UploadStatusResult {
  fileName: string
  uploadedBytes: number
  total: number
  complete: boolean
}

export interface FinalizeUploadResult {
  fileName: string
  key: string
}

export interface UploadFileRef {
  fileName: string
  size: number
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
}

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".")
  return dot === -1 ? "" : name.slice(dot).toLowerCase()
}

/** Why a file cannot be added, or null when it can. */
export function rejectReason(
  file: File,
  acceptedExtensions: string[],
  maxSizeMB: number
): string | null {
  if (!acceptedExtensions.includes(extensionOf(file.name))) {
    const list = acceptedExtensions.join(", ")
    return `${file.name}: solo se admiten archivos ${list}.`
  }
  if (file.size === 0) return `${file.name}: el archivo está vacío.`
  if (file.size > maxSizeMB * 1024 * 1024) {
    return `${file.name}: supera el máximo de ${maxSizeMB} MB.`
  }
  return null
}
