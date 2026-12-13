import type { AssemblyStatus } from './assembly'
import type { AssemblyProxy } from './assembly-proxy'
import { totalCoefficient, type RollUnit } from './assembly-roll'
import { attendanceOf } from './attendee'

/** F3-01 (D-030): statuses in which the desk registers attendance. */
export const DESK_STATUSES: AssemblyStatus[] = [
  'REGISTRATION',
  'IN_PROGRESS',
  'SUSPENDED',
]

export const CHECK_IN_METHODS = ['QR', 'MANUAL'] as const
export type CheckInMethod = (typeof CHECK_IN_METHODS)[number]

/** Same subject as the personal QR (D-027). */
export type DeskSubject =
  | { kind: 'user'; userId: string }
  | { kind: 'holder'; document: string }

export const subjectKey = (subject: DeskSubject) =>
  subject.kind === 'user'
    ? `user:${subject.userId}`
    : `doc:${subject.document}`

export const parseSubjectKey = (value: string): DeskSubject | null => {
  if (value.startsWith('user:')) {
    return { kind: 'user', userId: value.slice(5) }
  }
  if (value.startsWith('doc:')) {
    return { kind: 'holder', document: value.slice(4) }
  }
  return null
}

/** Person at the desk, with what identifies them in the roll and proxies. */
export interface DeskPerson {
  subject: DeskSubject
  userId: string | null
  email: string | null
  document: string | null
  fullName: string
}

/** Unit an attendee brings: their own or one of a grantor. */
export interface AttendeeUnit {
  rollUnitId: string
  tower: string
  number: string
  coefficient: number
  /** Proxy through which the unit comes; null for own units. */
  proxyId: string | null
  grantorName: string | null
}

export interface Attendee {
  id: string
  assemblyId: string
  subject: string
  userId: string | null
  document: string | null
  fullName: string
  method: CheckInMethod
  registeredBy: string
  registeredName: string
  registeredAt: Date
  units: AttendeeUnit[]
}

/** What the person may bring according to the roll and the proxies. */
export interface DeskEntitlement {
  units: AttendeeUnit[]
  /** Proxies they hold that are still pending: they do not count. */
  pending: AssemblyProxy[]
  /** Holder of the approved proxy the person granted, if any. */
  delegatedTo: string | null
}

const ownUnit = (unit: RollUnit): AttendeeUnit => ({
  rollUnitId: unit.id,
  tower: unit.tower,
  number: unit.number,
  coefficient: unit.coefficient,
  proxyId: null,
  grantorName: null,
})

/**
 * F3-01: units a person brings, with the same rules as the QR (D-027):
 * their own units unless they delegated, plus the units of every owner
 * whose approved proxy they hold.
 */
export function deskEntitlement(
  roll: RollUnit[],
  proxies: AssemblyProxy[],
  person: DeskPerson,
): DeskEntitlement {
  let own: RollUnit[] = []
  let held: AssemblyProxy[]
  let delegatedTo: string | null = null
  if (person.userId) {
    const attendance = attendanceOf(roll, proxies, {
      userId: person.userId,
      email: person.email ?? '',
    })
    held = attendance.held
    if (attendance.granted?.status === 'APPROVED') {
      delegatedTo = attendance.granted.holder.name
    } else {
      own = attendance.units
    }
  } else {
    held = proxies.filter(
      (proxy) =>
        proxy.isActive && proxy.holder.document === person.document,
    )
  }

  const units = own.map(ownUnit)
  for (const proxy of held.filter((p) => p.status === 'APPROVED')) {
    const grantorUnits = roll.filter((unit) =>
      unit.owners.some((owner) => owner.userId === proxy.grantorUserId),
    )
    for (const unit of grantorUnits) {
      if (units.some((u) => u.rollUnitId === unit.id)) continue
      units.push({
        ...ownUnit(unit),
        proxyId: proxy.id,
        grantorName: proxy.toDB().grantorName,
      })
    }
  }
  return {
    units,
    pending: held.filter((proxy) => proxy.status === 'PENDING'),
    delegatedTo,
  }
}

export interface PreviewUnit extends AttendeeUnit {
  /** Who already registered this unit, if someone else did. */
  takenBy: string | null
}

export interface DeskPreview {
  subject: string
  fullName: string
  /** This person's registration, if it already exists. */
  registered: Pick<Attendee, 'registeredAt' | 'registeredName'> | null
  units: PreviewUnit[]
  /** Coefficient of the units that would be registered now. */
  coefficient: number
  canRegister: boolean
  alerts: string[]
}

/** "Torre 1 - 502", as the roll shows it. */
export const unitLabel = (unit: Pick<AttendeeUnit, 'tower' | 'number'>) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

/** F3-01: what the operator sees before confirming. Nothing is saved. */
export function deskPreview(
  person: DeskPerson,
  entitlement: DeskEntitlement,
  attendees: Attendee[],
): DeskPreview {
  const key = subjectKey(person.subject)
  const mine = attendees.find((attendee) => attendee.subject === key)
  const takenBy = new Map<string, string>()
  for (const attendee of attendees) {
    if (attendee.subject === key) continue
    for (const unit of attendee.units) {
      takenBy.set(unit.rollUnitId, attendee.fullName)
    }
  }

  const units = entitlement.units.map((unit) => ({
    ...unit,
    takenBy: takenBy.get(unit.rollUnitId) ?? null,
  }))
  const free = units.filter((unit) => !unit.takenBy)
  const alerts: string[] = []
  if (mine) alerts.push('Ya está registrada.')
  if (entitlement.delegatedTo) {
    alerts.push(`Delegó su voto en ${entitlement.delegatedTo}.`)
  }
  for (const unit of units.filter((u) => u.takenBy)) {
    alerts.push(
      `La unidad ${unitLabel(unit)} ya la registró ${unit.takenBy}.`,
    )
  }
  for (const proxy of entitlement.pending) {
    alerts.push(
      `El poder de ${proxy.toDB().grantorName} está pendiente de ` +
        'aprobación: no cuenta.',
    )
  }
  if (entitlement.units.length === 0 && !entitlement.delegatedTo) {
    alerts.push('No tiene unidades ni poderes aprobados en esta asamblea.')
  }

  return {
    subject: key,
    fullName: person.fullName,
    registered: mine
      ? { registeredAt: mine.registeredAt, registeredName: mine.registeredName }
      : null,
    units,
    coefficient: totalCoefficient(free),
    canRegister: !mine && free.length > 0,
    alerts,
  }
}

/** Coefficient and units present among the registered attendees. */
export function deskTotals(attendees: Attendee[]) {
  const units = attendees.flatMap((attendee) => attendee.units)
  return {
    attendees: attendees.length,
    units: units.length,
    coefficient: totalCoefficient(units),
  }
}
