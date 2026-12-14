// F3-06/F3-07/F3-13/F3-14 (D-032): the pass on a phone and the presence
// checks of an assembly.

import type { AssemblyStatus, AssemblyType } from "./assembly-model"

export type PassState = "NOT_REGISTERED" | "PRESENT" | "ABSENT" | "LEFT"
// Whether the pass is bound to this device, to another one or to none.
export type PassDevice = "THIS" | "OTHER" | "NONE"

export const PASS_STATE_LABELS: Record<PassState, string> = {
  NOT_REGISTERED: "Sin registrar",
  PRESENT: "Presente",
  ABSENT: "Ausente",
  LEFT: "Se retiró",
}

export interface PassModel {
  assemblyId: string
  type: AssemblyType
  scheduledAt: string
  location: string
  status: AssemblyStatus
  fullName: string | null
  state: PassState
  device: PassDevice
  verification: {
    id: string
    number: number
    closesAt: string
    confirmed: boolean
  } | null
  canLeave: boolean
}

export interface PassInputModel {
  token: string
  deviceKey: string
  code?: string
}

export interface VerificationResultModel {
  presentCoefficient: number
  presentPercent: number
  requiredPercent: number
  reached: boolean
  confirmed: number
  absent: number
}

export interface VerificationModel {
  id: string
  number: number
  openedByName: string
  openedAt: string
  closesAt: string
  closedAt: string | null
  confirmed: number
  result: VerificationResultModel | null
}

export interface VerificationsModel {
  current: VerificationModel | null
  // Closed ones, newest first (F3-14).
  history: VerificationModel[]
}

export interface VerificationCodeModel {
  verificationId: string
  number: number
  code: string
  slotEndsAt: string
  closesAt: string
  confirmed: number
}

// What the room QR carries: a link that also works with the phone camera.
export const verifyUrl = (origin: string, assemblyId: string, code: string) =>
  `${origin}/verificar/${assemblyId}?c=${encodeURIComponent(code)}`

// The code inside a scanned room QR, or null if it is another QR.
export function codeFromRoomQr(text: string, assemblyId: string) {
  try {
    const url = new URL(text.trim())
    if (!url.pathname.endsWith(`/verificar/${assemblyId}`)) return null
    return url.searchParams.get("c")
  } catch {
    return null
  }
}
