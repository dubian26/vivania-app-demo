import { IS_MOCK_MODE } from "@/lib/constants"

// F2-07/F2-08 (D-026): files of an assembly. Only PDF, JPG or PNG; the
// backend checks the real type from the content.
export const UPLOAD_ACCEPT = "application/pdf,image/jpeg,image/png"
export const UPLOAD_CONTENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
]

// Demo mode runs inside a Vercel function, whose request body is limited
// to about 4.5 MB.
export const MAX_UPLOAD_MB = IS_MOCK_MODE ? 4 : 10
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

/** Message for a file the API would reject, or null when it is valid. */
export function uploadProblem(file: File | null): string | null {
  if (!file) return "Adjunta un archivo."
  if (!UPLOAD_CONTENT_TYPES.includes(file.type)) {
    return "Solo se admiten archivos PDF, JPG o PNG."
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `El archivo supera el máximo de ${MAX_UPLOAD_MB} MB.`
  }
  return null
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
}

// F2-07: documents shared with the owners before the assembly.
export interface AssemblyDocumentModel {
  id: string
  assemblyId: string
  title: string
  fileName: string
  contentType: string
  size: number
  uploadedBy: string
  createdAt: string
}

// F2-08: proxies (poderes).
export type ProxyStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVOKED"
export type ProxyOrigin = "OWNER" | "ADMIN"

export const PROXY_STATUS_LABELS: Record<ProxyStatus, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
  REVOKED: "Revocado",
}

export const PROXY_ORIGIN_LABELS: Record<ProxyOrigin, string> = {
  OWNER: "Otorgado por el propietario",
  ADMIN: "Registrado por la administración",
}

export interface ProxyHolderModel {
  userId: string | null
  name: string
  document: string
  email: string
}

export interface ProxyModel {
  id: string
  grantorUserId: string
  grantorName: string
  grantorUnits: string[]
  grantorCoefficient: number
  holder: ProxyHolderModel
  status: ProxyStatus
  origin: ProxyOrigin
  file: { name: string; contentType: string } | null
  reviewedAt: string | null
  rejectReason: string | null
  createdAt: string
}

export interface ProxyGrantorModel {
  userId: string
  fullName: string
  units: string[]
  coefficient: number
}

export interface ProxiesModel {
  assemblyId: string
  // Proxies are registered while the assembly is convened or in
  // registration.
  open: boolean
  maxProxiesPerPerson: number | null
  proxies: ProxyModel[]
  // Owners of the roll without a pending or approved proxy.
  availableGrantors: ProxyGrantorModel[]
}

export interface ProxyHolderInput {
  holderName: string
  holderDocument: string
  holderEmail: string
}

export type ProxyDecision = "APPROVE" | "REJECT"
