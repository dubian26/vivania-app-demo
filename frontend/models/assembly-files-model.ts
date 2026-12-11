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
