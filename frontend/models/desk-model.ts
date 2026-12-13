// F3-01/F3-02/F3-03 (D-030): registration desk of an assembly.

import type { AssemblyStatus } from "./assembly-model"

export type CheckInMethod = "QR" | "MANUAL"

export const CHECK_IN_METHOD_LABELS: Record<CheckInMethod, string> = {
  QR: "QR",
  MANUAL: "Manual",
}

export interface AttendeeUnitModel {
  rollUnitId: string
  tower: string
  number: string
  coefficient: number
  // Proxy through which the unit comes; null for own units.
  proxyId: string | null
  grantorName: string | null
}

export interface PreviewUnitModel extends AttendeeUnitModel {
  // Who already registered this unit, if someone else did.
  takenBy: string | null
}

export interface DeskPreviewModel {
  subject: string
  fullName: string
  registered: {
    attendeeId: string
    registeredAt: string
    registeredName: string
    // F3-05: set while the person is out of the room.
    leftAt: string | null
  } | null
  units: PreviewUnitModel[]
  // Coefficient of the units that would be registered now.
  coefficient: number
  canRegister: boolean
  // F3-05: registered and in the room: the desk records the exit.
  canLeave: boolean
  // F3-05: registered and out: the desk records the return.
  canReturn: boolean
  alerts: string[]
}

export interface AttendeeModel {
  id: string
  subject: string
  userId: string | null
  document: string | null
  fullName: string
  method: CheckInMethod
  registeredName: string
  registeredAt: string
  // F3-05: set while the person is out; their units do not count.
  leftAt: string | null
  units: AttendeeUnitModel[]
  coefficient: number
}

export interface AttendeesModel {
  assemblyId: string
  // Present people only; `left` counts those who went out (F3-05).
  totals: {
    attendees: number
    units: number
    coefficient: number
    left: number
  }
  attendees: AttendeeModel[]
}

export interface DeskCandidateModel {
  subject: string
  fullName: string
  detail: string
  registered: boolean
}

// What the desk sends: the scanned QR or the chosen person.
export type DeskInputModel = { token: string } | { subject: string }

export const unitLabel = (unit: Pick<AttendeeUnitModel, "tower" | "number">) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

// F3-04 (D-031): coefficient present against the frozen roll.
export interface QuorumModel {
  assemblyId: string
  status: AssemblyStatus
  totalCoefficient: number
  presentCoefficient: number
  // Present over total, as a percentage.
  presentPercent: number
  // Threshold of the rules (art. 45: more than half).
  requiredPercent: number
  // Present strictly above the threshold.
  reached: boolean
  attendees: number
  units: number
  left: number
  // Moves whenever attendance, status or agenda change.
  version: string
}
