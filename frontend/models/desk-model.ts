// F3-01/F3-02/F3-03 (D-030): registration desk of an assembly.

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
  registered: { registeredAt: string; registeredName: string } | null
  units: PreviewUnitModel[]
  // Coefficient of the units that would be registered now.
  coefficient: number
  canRegister: boolean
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
  units: AttendeeUnitModel[]
  coefficient: number
}

export interface AttendeesModel {
  assemblyId: string
  totals: { attendees: number; units: number; coefficient: number }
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
