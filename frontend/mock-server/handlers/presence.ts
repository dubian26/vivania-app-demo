import type { AuditDetail } from "@/models/audit-model"
import type { IdResult } from "@/models/id-result"
import type { UserInfoModel } from "@/models/user-info-model"
import type {
  BallotChoice,
  PassDevice,
  PassModel,
  VerificationCodeModel,
  VerificationModel,
  VerificationsModel,
} from "@/models/presence-model"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockAssembly, MockAttendee, MockVerification } from "../seed"
import { attendeeActor, auditUnits, recordAudit, userActor } from "../audit"
import { db } from "../store"
import { verifyAssemblyPass } from "../token"
import { VOTE_OPTION_LABELS, type VoteOption } from "@/models/agenda-model"
import { passVoting, validChoice, weightOf } from "./voting"
import {
  attendeeState,
  DESK_STATUSES,
  isPresent,
  quorumOf,
  saveMove,
} from "./desk"
import { liveChange } from "../live-queue"

// Mirrors backend verification.* and pass.* handlers and
// domain/assembly/verification.ts (F3-06, F3-07, F3-13, F3-14, D-032).

export const VERIFICATION_MS = 2 * 60_000
export const CODE_SLOT_MS = 20_000

const encoder = new TextEncoder()
const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("")

const slotOf = (at: number) => Math.floor(at / CODE_SLOT_MS)

export async function codeFor(secret: string, slot: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(String(slot))
  )
  return hex(signature).slice(0, 10)
}

async function isValidCode(secret: string, code: string, at: number) {
  const slot = slotOf(at)
  for (const s of [slot, slot - 1]) {
    if ((await codeFor(secret, s)) === code) return true
  }
  return false
}

const hashOf = async (deviceKey: string) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(deviceKey)))

const isOpen = (v: MockVerification, at: number) =>
  v.closedAt === null && at < Date.parse(v.closesAt)

export const confirmedIds = (verificationId: string) =>
  new Set(
    db()
      .confirmations.filter((c) => c.verificationId === verificationId)
      .map((c) => c.attendeeId)
  )

const attendeesOf = (assemblyId: string) =>
  db().attendees.filter((a) => a.assemblyId === assemblyId)

// Closes a verification: who did not confirm becomes absent (F3-07).
export function close(
  assembly: MockAssembly,
  v: MockVerification,
  at: string,
  // Who closed it; null when its 2 minutes ran out (the system).
  by: UserInfoModel | null = null
) {
  if (v.closedAt !== null) return
  v.closedAt = at
  const confirmed = confirmedIds(v.id)
  const absent = attendeesOf(assembly.id).filter(
    (a) => isPresent(a) && a.registeredAt < v.openedAt && !confirmed.has(a.id)
  )
  for (const attendee of absent) attendee.absentSince = at
  liveChange(assembly.id, "presence")
  const quorum = quorumOf(assembly)
  v.result = {
    presentCoefficient: quorum.presentCoefficient,
    presentPercent: quorum.presentPercent,
    requiredPercent: quorum.requiredPercent,
    reached: quorum.reached,
    confirmed: confirmed.size,
    absent: absent.length,
  }
  recordAudit({
    assemblyId: assembly.id,
    kind: "VERIFICATION_CLOSED",
    at,
    actor: by ? userActor(by) : null,
    detail: {
      verificationId: v.id,
      number: v.number,
      ...v.result,
      absentNames: absent.map((attendee) => attendee.fullName),
    },
  })
}

// All verifications of the assembly, closing the one whose time ended.
function listOf(assembly: MockAssembly, now = Date.now()) {
  const list = db()
    .verifications.filter((v) => v.assemblyId === assembly.id)
    .sort((a, b) => a.number - b.number)
  const expired = list.find((v) => v.closedAt === null && !isOpen(v, now))
  if (expired) close(assembly, expired, expired.closesAt)
  return list
}

export const currentOf = (assembly: MockAssembly, now = Date.now()) =>
  listOf(assembly, now).find((v) => isOpen(v, now)) ?? null

// Transition to SUSPENDED/FINISHED closes the open verification.
export function closeOpenVerification(
  assembly: MockAssembly,
  by: UserInfoModel
) {
  const open = listOf(assembly).find((v) => v.closedAt === null)
  if (open) close(assembly, open, new Date().toISOString(), by)
}

const view = (v: MockVerification, confirmed: number): VerificationModel => ({
  id: v.id,
  number: v.number,
  openedByName: v.openedByName,
  openedAt: v.openedAt,
  closesAt: v.closesAt,
  closedAt: v.closedAt,
  confirmed: v.result?.confirmed ?? confirmed,
  result: v.result,
})

async function load(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return { assembly, user: context.user }
}

// GET /assemblies/:id/verifications
export async function list(ctx: MockContext): Promise<VerificationsModel> {
  const { assembly } = await load(ctx, "/asambleas/acceso")
  const all = listOf(assembly)
  const open = all.find((v) => v.closedAt === null) ?? null
  return {
    current: open && view(open, confirmedIds(open.id).size),
    history: all
      .filter((v) => v.closedAt !== null)
      .reverse()
      .map((v) => view(v, 0)),
  }
}

// Opens a presence check: by hand or with each voting (D-005).
export function openCheck(
  assembly: MockAssembly,
  user: UserInfoModel,
  now = Date.now()
): MockVerification {
  if (assembly.status !== "IN_PROGRESS") {
    throw Errors.verificationNotInProgress()
  }
  const all = listOf(assembly, now)
  if (all.some((v) => v.closedAt === null)) {
    throw Errors.verificationAlreadyOpen()
  }
  const verification: MockVerification = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    number: all.length + 1,
    secret: crypto.randomUUID(),
    openedByName: `${user.firstName} ${user.lastName}`.trim(),
    openedAt: new Date(now).toISOString(),
    closesAt: new Date(now + VERIFICATION_MS).toISOString(),
    closedAt: null,
    result: null,
  }
  db().verifications.push(verification)
  recordAudit({
    assemblyId: assembly.id,
    kind: "VERIFICATION_OPENED",
    at: verification.openedAt,
    actor: userActor(user),
    detail: {
      verificationId: verification.id,
      number: verification.number,
      closesAt: verification.closesAt,
    },
  })
  liveChange(assembly.id, "presence")
  return verification
}

// POST /assemblies/:id/verifications
export async function open(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const { id, number } = openCheck(assembly, user)
  return {
    id,
    message:
      `Verificación ${number} abierta: los asistentes tienen 2 minutos ` +
      "para escanear el QR de la sala.",
  }
}

// POST /assemblies/:id/verifications/:verificationId/close
export async function closeNow(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const current = currentOf(assembly)
  if (!current || current.id !== ctx.params.verificationId) {
    throw Errors.verificationNotOpen()
  }
  close(assembly, current, new Date().toISOString(), user)
  ctx.status = 200
  return { id: current.id, message: `Verificación ${current.number} cerrada.` }
}

// GET /assemblies/:id/verifications/current/code
export async function code(ctx: MockContext): Promise<VerificationCodeModel> {
  const { assembly } = await load(ctx, "/asambleas/conducir")
  const now = Date.now()
  const current = currentOf(assembly, now)
  if (!current) throw Errors.verificationNotOpen()
  const slot = slotOf(now)
  return {
    verificationId: current.id,
    number: current.number,
    code: await codeFor(current.secret, slot),
    slotEndsAt: new Date((slot + 1) * CODE_SLOT_MS).toISOString(),
    closesAt: current.closesAt,
    confirmed: confirmedIds(current.id).size,
  }
}

interface LoadedPass {
  assembly: MockAssembly
  attendee: MockAttendee | null
  device: PassDevice
  code: string
  body: { votingId?: string; choice?: string; option?: unknown }
}

// F3-13: the pass on a phone; the first device after the desk keeps it.
async function loadPass(ctx: MockContext): Promise<LoadedPass> {
  const body = await ctx.body<{
    token?: unknown
    deviceKey?: unknown
    code?: unknown
    votingId?: string
    choice?: string
    option?: unknown
  }>()
  const token = typeof body.token === "string" ? body.token.trim() : ""
  const key = typeof body.deviceKey === "string" ? body.deviceKey.trim() : ""
  if (token.length < 10 || key.length < 16 || key.length > 100) {
    const message = "El pase o el dispositivo no son válidos"
    throw Errors.validation([{ property: "", message }])
  }
  const pass = await verifyAssemblyPass(token)
  if (!pass) throw Errors.deskInvalidQr()
  const assembly = db().assemblies.find((a) => a.id === pass.assemblyId)
  if (!assembly) throw Errors.deskInvalidQr()
  const attendee =
    attendeesOf(assembly.id).find((a) => a.subject === pass.subject) ?? null
  const hash = await hashOf(key)
  let device: PassDevice = "NONE"
  if (attendee?.deviceHash) {
    device = attendee.deviceHash === hash ? "THIS" : "OTHER"
  } else if (attendee && DESK_STATUSES.includes(assembly.status)) {
    attendee.deviceHash = hash
    device = "THIS"
    recordAudit({
      assemblyId: assembly.id,
      kind: "DEVICE_BOUND",
      at: new Date().toISOString(),
      actor: attendeeActor(attendee),
      attendee,
      deviceHash: hash,
    })
    liveChange(assembly.id, "attendance", [attendee.subject])
  }
  const code = typeof body.code === "string" ? body.code.trim() : ""
  ctx.status = 200
  return { assembly, attendee, device, code, body }
}

// POST /attendance/pass
export async function pass(ctx: MockContext): Promise<PassModel> {
  const { assembly, attendee, device } = await loadPass(ctx)
  const state = attendee ? attendeeState(attendee) : "NOT_REGISTERED"
  const open = attendee ? currentOf(assembly) : null
  return {
    assemblyId: assembly.id,
    type: assembly.type,
    scheduledAt: assembly.scheduledAt,
    location: assembly.location,
    status: assembly.status,
    fullName: attendee?.fullName ?? null,
    state,
    device,
    verification: open && {
      id: open.id,
      number: open.number,
      closesAt: open.closesAt,
      confirmed: confirmedIds(open.id).has(attendee!.id),
    },
    canLeave:
      device === "THIS" &&
      state !== "LEFT" &&
      DESK_STATUSES.includes(assembly.status),
    voting: attendee
      ? (passVoting(assembly, attendee, device)?.view ?? null)
      : null,
  }
}

// POST /attendance/confirm
export async function confirm(ctx: MockContext): Promise<IdResult> {
  const { assembly, attendee, device, code } = await loadPass(ctx)
  if (!attendee) throw Errors.deskNotRegistered()
  if (device !== "THIS") throw Errors.verificationOtherDevice()
  if (attendee.leftAt) throw Errors.verificationLeft()
  const now = Date.now()
  const current = currentOf(assembly, now)
  if (!current) throw Errors.verificationNotOpen()
  if (!(await isValidCode(current.secret, code, now))) {
    throw Errors.verificationInvalidCode()
  }
  if (confirmedIds(current.id).has(attendee.id)) {
    throw Errors.verificationAlreadyConfirmed()
  }
  const at = new Date(now).toISOString()
  db().confirmations.push({
    verificationId: current.id,
    attendeeId: attendee.id,
    at,
  })
  recordAudit({
    assemblyId: assembly.id,
    kind: "PRESENCE_CONFIRMED",
    at,
    actor: attendeeActor(attendee),
    attendee,
    deviceHash: attendee.deviceHash,
    detail: {
      verificationId: current.id,
      number: current.number,
      wasAbsent: attendee.absentSince !== null,
    },
  })
  attendee.absentSince = null
  liveChange(assembly.id, "attendance", [attendee.subject])
  return { id: current.id, message: "Presencia confirmada. ¡Gracias!" }
}

// POST /attendance/vote (F3-09, D-033)
export async function vote(ctx: MockContext): Promise<IdResult> {
  const { assembly, attendee, device, body } = await loadPass(ctx)
  if (!attendee) throw Errors.deskNotRegistered()
  const choice = body.choice as BallotChoice | undefined
  if (!body.votingId || !choice) throw Errors.votingNotOpen()
  const open = passVoting(assembly, attendee, device)
  if (!open || open.voting.id !== body.votingId) throw Errors.votingNotOpen()
  const option = typeof body.option === "number" ? body.option : null
  if (!validChoice(open.voting, choice, body.option)) {
    throw Errors.votingInvalidChoice()
  }
  if (open.reason === "OTHER_DEVICE") throw Errors.verificationOtherDevice()
  if (open.reason === "ALREADY_VOTED") throw Errors.votingAlreadyVoted()
  if (open.reason === "NOT_PRESENT") throw Errors.votingNotPresent()
  if (open.reason === "CONFIRM_FIRST") throw Errors.votingConfirmFirst()
  const vote = {
    choice,
    option,
    coefficient: weightOf("COEFFICIENT", attendee.units),
    units: attendee.units.length,
  }
  // F5-02 (D-044): a secret ballot only says who voted; the answer goes
  // apart, with no person and no time.
  const secret = open.voting.secret === true
  const ballot = {
    ...vote,
    id: crypto.randomUUID(),
    votingId: open.voting.id,
    attendeeId: attendee.id,
    choice: secret ? null : choice,
    option: secret ? null : option,
    at: new Date().toISOString(),
  }
  db().ballots.push(ballot)
  if (secret) {
    db().secretVotes.push({
      ...vote,
      id: crypto.randomUUID(),
      votingId: open.voting.id,
    })
  }
  const answer =
    choice === "OPTION" && option !== null
      ? open.voting.options[option]
      : VOTE_OPTION_LABELS[choice as VoteOption]
  const said = choice === "OPTION" ? `«${answer}».` : `${answer}.`
  const detail: AuditDetail = secret
    ? { secret: true }
    : { choice, option, answer }
  recordAudit({
    assemblyId: assembly.id,
    kind: "BALLOT",
    at: ballot.at,
    actor: attendeeActor(attendee),
    attendee,
    deviceHash: attendee.deviceHash,
    detail: {
      votingId: ballot.votingId,
      question: open.voting.question,
      ...detail,
      coefficient: ballot.coefficient,
      units: auditUnits(attendee),
    },
  })
  liveChange(assembly.id, "ballot", [attendee.subject])
  const kind = secret ? "Voto secreto registrado" : "Voto registrado"
  return { id: open.voting.id, message: `${kind}: ${said}` }
}

// POST /attendance/leave
export async function leave(ctx: MockContext): Promise<IdResult> {
  const { assembly, attendee, device } = await loadPass(ctx)
  if (!attendee) throw Errors.deskNotRegistered()
  if (device !== "THIS") throw Errors.verificationOtherDevice()
  if (!DESK_STATUSES.includes(assembly.status)) throw Errors.deskClosed()
  if (attendee.leftAt) throw Errors.deskNotPresent()
  saveMove(attendee, "LEFT", {
    id: attendee.userId ?? attendee.subject,
    name: attendee.fullName,
    selfService: true,
  })
  return {
    id: attendee.id,
    message: "Registramos tu salida. Si vuelves, pasa por la mesa de registro.",
  }
}
