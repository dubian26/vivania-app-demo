import type { AssemblyStatus, AssemblyType } from "./assembly-model"
import type { ProxyOrigin, ProxyStatus } from "./assembly-files-model"
import type { UnitType } from "./unit-model"

// F2-11: assemblies as an owner or a proxy holder sees them (D-027).

export interface MyAssemblyItemModel {
  id: string
  type: AssemblyType
  scheduledAt: string
  location: string
  status: AssemblyStatus
}

/** Why there is no QR: the vote was delegated, the proxy is pending or
 * the assembly is over. */
export type NoQrReason = "DELEGATED" | "PENDING_PROXY" | "CLOSED"

export interface MyAssemblyModel extends MyAssemblyItemModel {
  condominiumName: string
  agenda: { position: number; title: string; voted: boolean }[]
  documents: { id: string; title: string; fileName: string; size: number }[]
  units: {
    type: UnitType
    tower: string
    number: string
    coefficient: number
  }[]
  coefficient: number
  grantedProxy: {
    id: string
    status: ProxyStatus
    origin: ProxyOrigin
    holderName: string
    holderEmail: string
  } | null
  heldProxies: {
    id: string
    status: ProxyStatus
    grantorName: string
    units: string[]
    coefficient: number
  }[]
  proxiesOpen: boolean
  qr: { token: string; expiresAt: string } | null
  noQrReason: NoQrReason | null
  // F3-05: registration at the desk; leftAt while out of the room.
  presence: { registeredAt: string; leftAt: string | null } | null
  // F3-05: «Me retiro» is offered while the desk is open.
  canLeave: boolean
}

export const NO_QR_TEXT: Record<NoQrReason, string> = {
  DELEGATED:
    "Delegaste tu voto con un poder aprobado: tu apoderado recibe el " +
    "código y te representa en la asamblea.",
  PENDING_PROXY:
    "Tu código aparece cuando la administración apruebe el poder que " +
    "te otorgaron.",
  CLOSED: "La asamblea terminó: el código ya no se usa.",
}
