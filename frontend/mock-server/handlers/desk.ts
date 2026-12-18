import type { AssemblyStatus } from "@/models/assembly-model"
import type {
  AttendeeUnitModel,
  AttendeesModel,
  DeskCandidateModel,
  DeskPreviewModel,
  CheckInMethod,
  QuorumModel,
} from "@/models/desk-model"
import type { IdResult } from "@/models/id-result"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockAssembly, MockAttendee, MockProxy } from "../seed"
import { auditUnits, recordAudit, userActor } from "../audit"
import { db } from "../store"
import { verifyAssemblyPass } from "../token"
import { countBallots } from "./voting"
import { liveChange } from "../live-queue"
import { SECOND_CALL_MIN_OWNERS } from "@/lib/business-days"

// Mirrors backend desk.service, preview-check-in, register-attendee,
// list-attendees and search-desk, and domain/assembly/desk.ts (F3-01,
// F3-02, F3-03, D-030).

export const DESK_STATUSES: AssemblyStatus[] = [
  "REGISTRATION",
  "IN_PROGRESS",
  "SUSPENDED",
]
const MAX_RESULTS = 20
const SUBJECT_RE = /^(user:[0-9a-f-]{36}|doc:\S{3,15})$/

interface Person {
  subject: string
  userId: string | null
  email: string | null
  document: string | null
  fullName: string
}

// Counts for the quorum: in the room and not absent (F3-05, F3-07).
export const isPresent = (a: Pick<MockAttendee, "leftAt" | "absentSince">) =>
  a.leftAt === null && a.absentSince === null

export const attendeeState = (
  a: Pick<MockAttendee, "leftAt" | "absentSince">
): "PRESENT" | "ABSENT" | "LEFT" =>
  a.leftAt ? "LEFT" : a.absentSince ? "ABSENT" : "PRESENT"

const round = (value: number) => Math.round(value * 1e6) / 1e6
const sum = (units: { coefficient: number }[]) =>
  round(units.reduce((total, unit) => total + unit.coefficient, 0))

const unitLabel = (unit: { tower: string; number: string }) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()

const isActive = (proxy: MockProxy) =>
  proxy.status === "PENDING" || proxy.status === "APPROVED"

async function openAssembly(ctx: MockContext): Promise<MockAssembly> {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/asambleas/mesa")
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  if (!DESK_STATUSES.includes(assembly.status)) throw Errors.deskClosed()
  return assembly
}

const rollOf = (assemblyId: string) =>
  db().rollUnits.filter((unit) => unit.assemblyId === assemblyId)
const proxiesOf = (assemblyId: string) =>
  db().proxies.filter((p) => p.assemblyId === assemblyId && isActive(p))
const attendeesOf = (assemblyId: string) =>
  db()
    .attendees.filter((a) => a.assemblyId === assemblyId)
    .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))

function findPerson(subject: string, proxies: MockProxy[]): Person {
  if (subject.startsWith("user:")) {
    const userId = subject.slice(5)
    const user = db().users.find((u) => u.id === userId)
    if (!user) throw Errors.deskPersonNotFound()
    return {
      subject,
      userId,
      email: user.email,
      document: null,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
    }
  }
  const document = subject.slice(4)
  const proxy = proxies.find((p) => p.holder.document === document)
  if (!proxy) throw Errors.deskPersonNotFound()
  return {
    subject,
    userId: null,
    email: null,
    document,
    fullName: proxy.holder.name,
  }
}

function entitlement(assemblyId: string, person: Person) {
  const roll = rollOf(assemblyId)
  const proxies = proxiesOf(assemblyId)
  let own: typeof roll = []
  let held: MockProxy[]
  let delegatedTo: string | null = null
  if (person.userId) {
    const email = (person.email ?? "").trim().toLowerCase()
    held = proxies.filter(
      (p) => p.holder.userId === person.userId || p.holder.email === email
    )
    const granted = proxies.find((p) => p.grantorUserId === person.userId)
    if (granted?.status === "APPROVED") {
      delegatedTo = granted.holder.name
    } else {
      own = roll.filter((unit) =>
        unit.owners.some((owner) => owner.userId === person.userId)
      )
    }
  } else {
    held = proxies.filter((p) => p.holder.document === person.document)
  }

  const units: AttendeeUnitModel[] = own.map((unit) => ({
    rollUnitId: unit.id,
    tower: unit.tower,
    number: unit.number,
    coefficient: unit.coefficient,
    proxyId: null,
    grantorName: null,
  }))
  for (const proxy of held.filter((p) => p.status === "APPROVED")) {
    for (const unit of roll) {
      const owns = unit.owners.some((o) => o.userId === proxy.grantorUserId)
      if (!owns || units.some((u) => u.rollUnitId === unit.id)) continue
      units.push({
        rollUnitId: unit.id,
        tower: unit.tower,
        number: unit.number,
        coefficient: unit.coefficient,
        proxyId: proxy.id,
        grantorName: proxy.grantorName,
      })
    }
  }
  const pending = held.filter((p) => p.status === "PENDING")
  return { units, pending, delegatedTo }
}

function preview(assemblyId: string, person: Person): DeskPreviewModel {
  const rights = entitlement(assemblyId, person)
  const participates =
    rights.units.length > 0 ||
    rights.pending.length > 0 ||
    rights.delegatedTo !== null
  if (!participates) throw Errors.deskPersonNotFound()

  const attendees = attendeesOf(assemblyId)
  const mine = attendees.find((a) => a.subject === person.subject)
  const takenBy = new Map<string, string>()
  for (const attendee of attendees) {
    if (attendee.subject === person.subject) continue
    for (const unit of attendee.units) {
      takenBy.set(unit.rollUnitId, attendee.fullName)
    }
  }
  const units = rights.units.map((unit) => ({
    ...unit,
    takenBy: takenBy.get(unit.rollUnitId) ?? null,
  }))
  const free = units.filter((unit) => !unit.takenBy)
  const alerts: string[] = []
  if (mine && isPresent(mine)) alerts.push("Ya está registrada.")
  if (mine?.leftAt) {
    alerts.push("Se retiró de la asamblea: su coeficiente no cuenta.")
  } else if (mine?.absentSince) {
    alerts.push(
      "Quedó ausente en la última verificación: no cuenta hasta que " +
        "confirme o pase por la mesa."
    )
  }
  if (rights.delegatedTo) {
    alerts.push(`Delegó su voto en ${rights.delegatedTo}.`)
  }
  for (const unit of units.filter((u) => u.takenBy)) {
    alerts.push(`La unidad ${unitLabel(unit)} ya la registró ${unit.takenBy}.`)
  }
  for (const proxy of rights.pending) {
    alerts.push(
      `El poder de ${proxy.grantorName} está pendiente de aprobación: ` +
        "no cuenta."
    )
  }
  return {
    subject: person.subject,
    fullName: person.fullName,
    registered: mine
      ? {
          attendeeId: mine.id,
          registeredAt: mine.registeredAt,
          registeredName: mine.registeredName,
          leftAt: mine.leftAt,
          absentSince: mine.absentSince,
          hasDevice: mine.deviceHash !== null,
        }
      : null,
    units: mine
      ? mine.units.map((unit) => ({ ...unit, takenBy: null }))
      : units,
    coefficient: sum(mine ? mine.units : free),
    canRegister: !mine && free.length > 0,
    canLeave: mine !== undefined && isPresent(mine),
    canReturn: mine !== undefined && !isPresent(mine),
    alerts,
  }
}

async function prepare(ctx: MockContext) {
  const assembly = await openAssembly(ctx)
  const body = await ctx.body<{ token?: unknown; subject?: unknown }>()
  const token = typeof body.token === "string" ? body.token.trim() : ""
  const raw = typeof body.subject === "string" ? body.subject.trim() : ""
  if (Boolean(token) === Boolean(raw)) {
    const message = "Escanea un código QR o elige a una persona"
    throw Errors.validation([{ property: "", message }])
  }

  let subject: string
  let method: CheckInMethod
  if (token) {
    const pass = await verifyAssemblyPass(token)
    if (!pass) throw Errors.deskInvalidQr()
    if (pass.assemblyId !== assembly.id) throw Errors.deskOtherAssembly()
    subject = pass.subject
    method = "QR"
  } else {
    if (!SUBJECT_RE.test(raw)) {
      const message = "La persona no es válida"
      throw Errors.validation([{ property: "subject", message }])
    }
    subject = raw
    method = "MANUAL"
  }
  const person = findPerson(subject, proxiesOf(assembly.id))
  return { assembly, person, method, preview: preview(assembly.id, person) }
}

// POST /assemblies/:id/desk/preview
export async function previewCheckIn(
  ctx: MockContext
): Promise<DeskPreviewModel> {
  const { preview: result } = await prepare(ctx)
  ctx.status = 200
  return result
}

// POST /assemblies/:id/desk/attendees
export async function register(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  const { assembly, person, method, preview: result } = await prepare(ctx)
  if (result.registered) {
    throw Errors.deskAlreadyRegistered(result.registered.registeredName)
  }
  if (!result.canRegister) throw Errors.deskNothingToRegister()

  const units = result.units
    .filter((unit) => !unit.takenBy)
    .map((unit) => ({
      rollUnitId: unit.rollUnitId,
      tower: unit.tower,
      number: unit.number,
      coefficient: unit.coefficient,
      proxyId: unit.proxyId,
      grantorName: unit.grantorName,
    }))
  const operator = context.user
  const attendee: MockAttendee = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    subject: person.subject,
    userId: person.userId,
    document: person.document,
    fullName: person.fullName,
    method,
    registeredBy: operator.id,
    registeredName: `${operator.firstName} ${operator.lastName}`.trim(),
    registeredAt: new Date().toISOString(),
    leftAt: null,
    absentSince: null,
    deviceHash: null,
    units,
    coefficient: sum(units),
  }
  db().attendees.push(attendee)
  recordAudit({
    assemblyId: assembly.id,
    kind: "CHECK_IN",
    at: attendee.registeredAt,
    actor: userActor(operator),
    attendee,
    detail: {
      method,
      document: person.document,
      coefficient: attendee.coefficient,
      units: auditUnits(attendee),
    },
  })
  liveChange(assembly.id, "attendance", [attendee.subject])

  const count = units.length === 1 ? "1 unidad" : `${units.length} unidades`
  const percent = attendee.coefficient.toLocaleString("es-CO", {
    maximumFractionDigits: 4,
  })
  return {
    id: attendee.id,
    message: `${person.fullName} quedó registrada con ${count} (${percent} %).`,
  }
}

// GET /assemblies/:id/desk/attendees
export async function list(ctx: MockContext): Promise<AttendeesModel> {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/asambleas/mesa")
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()

  const attendees = attendeesOf(assembly.id)
  return {
    assemblyId: assembly.id,
    totals: deskTotals(attendees),
    attendees: attendees.map((attendee) => ({
      id: attendee.id,
      subject: attendee.subject,
      userId: attendee.userId,
      document: attendee.document,
      fullName: attendee.fullName,
      method: attendee.method,
      registeredName: attendee.registeredName,
      registeredAt: attendee.registeredAt,
      leftAt: attendee.leftAt,
      absentSince: attendee.absentSince,
      state: attendeeState(attendee),
      hasDevice: attendee.deviceHash !== null,
      units: attendee.units,
      coefficient: attendee.coefficient,
    })),
  }
}

// F3-05: those who left only count in `left`.
function deskTotals(attendees: MockAttendee[]) {
  const present = attendees.filter(isPresent)
  const units = present.flatMap((a) => a.units)
  return {
    attendees: present.length,
    units: units.length,
    coefficient: sum(units),
    left: attendees.filter((a) => a.leftAt !== null).length,
    absent: attendees.filter((a) => a.leftAt === null && a.absentSince).length,
  }
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000
const percentText = (value: number) =>
  `${value.toLocaleString("es-CO", { maximumFractionDigits: 4 })} %`

// Owners an attendee stands for: themselves with units of their own,
// plus each owner who gave them a proxy (F4-05).
export function ownersOf(attendee: Pick<MockAttendee, "units">) {
  const own = attendee.units.some((unit) => unit.proxyId === null) ? 1 : 0
  const proxies = new Set(
    attendee.units
      .filter((unit) => unit.proxyId !== null)
      .map((unit) => unit.proxyId)
  )
  return own + proxies.size
}

// Mirrors domain/assembly/quorum.ts (F3-04, D-031; F4-05, D-043).
export function quorumOf(assembly: MockAssembly): QuorumModel {
  const total = sum(rollOf(assembly.id))
  const attendees = attendeesOf(assembly.id)
  const totals = deskTotals(attendees)
  const condominium = db().condominiums.find(
    (c) => c.id === assembly.condominiumId
  )
  const requiredPercent = condominium?.rules.quorumPercent ?? 50
  const presentPercent =
    total > 0 ? round4((totals.coefficient / total) * 100) : 0
  const secondCall = Boolean(assembly.secondCallOf)
  const owners = attendees
    .filter(isPresent)
    .reduce((total, attendee) => total + ownersOf(attendee), 0)
  const reached = secondCall
    ? owners >= SECOND_CALL_MIN_OWNERS
    : presentPercent > requiredPercent
  const events = db().assemblyEvents.filter(
    (e) => e.assemblyId === assembly.id
  ).length
  const verifications = db().verifications.filter(
    (v) => v.assemblyId === assembly.id
  )
  const closed = verifications.filter((v) => v.closedAt !== null).length
  const ids = new Set(verifications.map((v) => v.id))
  const confirmations = db().confirmations.filter((c) =>
    ids.has(c.verificationId)
  ).length
  return {
    assemblyId: assembly.id,
    status: assembly.status,
    totalCoefficient: total,
    presentCoefficient: totals.coefficient,
    presentPercent,
    requiredPercent,
    reached,
    secondCall,
    owners,
    attendees: totals.attendees,
    units: totals.units,
    left: totals.left,
    absent: totals.absent,
    version: [
      assembly.status,
      events,
      totals.attendees,
      totals.left,
      totals.absent,
      totals.coefficient,
      verifications.length,
      closed,
      confirmations,
      countBallots(assembly.id),
    ].join(":"),
  }
}

export function quorumSummary(quorum: QuorumModel) {
  if (quorum.secondCall) {
    const owners = quorum.owners === 1 ? "propietario" : "propietarios"
    return (
      `${quorum.owners} ${owners} presente; en segunda convocatoria ` +
      `se requieren al menos ${SECOND_CALL_MIN_OWNERS}`
    )
  }
  return (
    `${percentText(quorum.presentPercent)} presente; se requiere más del ` +
    percentText(quorum.requiredPercent)
  )
}

// GET /assemblies/:id/quorum
export async function quorum(ctx: MockContext): Promise<QuorumModel> {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/asambleas/acceso")
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return quorumOf(assembly)
}

// F3-05: records an exit or a return with its move.
export function saveMove(
  attendee: MockAttendee,
  kind: "LEFT" | "RETURNED",
  by: { id: string; name: string; selfService: boolean }
) {
  const at = new Date().toISOString()
  attendee.leftAt = kind === "LEFT" ? at : null
  // Coming back through the desk also ends an absence (F3-07).
  if (kind === "RETURNED") attendee.absentSince = null
  db().attendanceMoves.push({
    id: crypto.randomUUID(),
    attendeeId: attendee.id,
    assemblyId: attendee.assemblyId,
    kind,
    byUserId: by.id,
    byName: by.name,
    selfService: by.selfService,
    at,
  })
  recordAudit({
    assemblyId: attendee.assemblyId,
    kind,
    at,
    actor: { id: by.id, name: by.name },
    attendee,
    deviceHash: by.selfService ? attendee.deviceHash : null,
    detail: { selfService: by.selfService },
  })
  liveChange(attendee.assemblyId, "attendance", [attendee.subject])
}

async function move(
  ctx: MockContext,
  kind: "LEFT" | "RETURNED"
): Promise<IdResult> {
  const context = await requireContext(ctx)
  const assembly = await openAssembly(ctx)
  const attendee = db().attendees.find(
    (a) => a.assemblyId === assembly.id && a.id === ctx.params.attendeeId
  )
  if (!attendee) throw Errors.deskAttendeeNotFound()
  if (kind === "LEFT" && !isPresent(attendee)) throw Errors.deskNotPresent()
  if (kind === "RETURNED" && isPresent(attendee)) throw Errors.deskNotLeft()
  const operator = context.user
  saveMove(attendee, kind, {
    id: operator.id,
    name: `${operator.firstName} ${operator.lastName}`.trim(),
    selfService: false,
  })
  ctx.status = 200
  return {
    id: attendee.id,
    message:
      kind === "LEFT"
        ? `Salida de ${attendee.fullName} registrada: su coeficiente ya ` +
          "no cuenta para el quórum."
        : `${attendee.fullName} volvió a la sala.`,
  }
}

// POST /assemblies/:id/desk/attendees/:attendeeId/release-device (F3-13)
export async function releaseDevice(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  const assembly = await openAssembly(ctx)
  const attendee = db().attendees.find(
    (a) => a.assemblyId === assembly.id && a.id === ctx.params.attendeeId
  )
  if (!attendee) throw Errors.deskAttendeeNotFound()
  recordAudit({
    assemblyId: assembly.id,
    kind: "DEVICE_RELEASED",
    at: new Date().toISOString(),
    actor: userActor(context.user),
    attendee,
    deviceHash: attendee.deviceHash,
  })
  attendee.deviceHash = null
  liveChange(assembly.id, "attendance", [attendee.subject])
  ctx.status = 200
  return {
    id: attendee.id,
    message:
      `Dispositivo de ${attendee.fullName} liberado: el próximo celular ` +
      "que abra su pase queda activo.",
  }
}

// POST /assemblies/:id/desk/attendees/:attendeeId/leave
export const leave = (ctx: MockContext) => move(ctx, "LEFT")
// POST /assemblies/:id/desk/attendees/:attendeeId/return
export const comeBack = (ctx: MockContext) => move(ctx, "RETURNED")

// GET /assemblies/:id/desk/search?q=
export async function search(ctx: MockContext): Promise<DeskCandidateModel[]> {
  const assembly = await openAssembly(ctx)
  const raw = (ctx.query.get("q") ?? "").trim()
  if (raw.length < 2) {
    const message = "Escribe al menos 2 caracteres"
    throw Errors.validation([{ property: "q", message }])
  }
  const q = normalize(raw)
  const registered = new Set(attendeesOf(assembly.id).map((a) => a.subject))
  const found = new Map<string, DeskCandidateModel>()
  const add = (subject: string, fullName: string, detail: string) => {
    const current = found.get(subject)
    if (current) {
      if (!current.detail.includes(detail)) {
        current.detail = `${current.detail} · ${detail}`
      }
      return
    }
    found.set(subject, {
      subject,
      fullName,
      detail,
      registered: registered.has(subject),
    })
  }

  for (const unit of rollOf(assembly.id)) {
    const compact = `${unit.tower}-${unit.number}`
    const unitMatch =
      normalize(compact).includes(q) || normalize(unit.number) === q
    for (const owner of unit.owners) {
      if (unitMatch || normalize(owner.fullName).includes(q)) {
        add(`user:${owner.userId}`, owner.fullName, `Unidad ${unitLabel(unit)}`)
      }
    }
  }
  for (const proxy of proxiesOf(assembly.id)) {
    const { holder } = proxy
    const holderMatch =
      normalize(holder.name).includes(q) || holder.document.includes(q)
    const grantorMatch = found.has(`user:${proxy.grantorUserId}`)
    if (!holderMatch && !grantorMatch) continue
    const subject = holder.userId
      ? `user:${holder.userId}`
      : `doc:${holder.document}`
    add(subject, holder.name, `Apoderado de ${proxy.grantorName}`)
  }
  return [...found.values()].slice(0, MAX_RESULTS)
}
