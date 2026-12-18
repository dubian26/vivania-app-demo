import {
  ASSEMBLY_STATUS_LABELS,
  type AssemblyEventModel,
  type AssemblyEventType,
  type AssemblyStatus,
  type ConductStatus,
} from "@/models/assembly-model"

import {
  formatAssemblyDate,
  formatAssemblyTime,
} from "@/lib/assembly-schedule"

import type { AssemblyAuditModel, AuditDetail } from "@/models/audit-model"
import type { IdResult } from "@/models/id-result"
import type { UserInfoModel } from "@/models/user-info-model"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockAgendaItem, MockAssembly } from "../seed"
import { auditOf, recordEvent } from "../audit"
import { db } from "../store"
import { quorumOf, quorumSummary } from "./desk"
import { closeOpenVerification } from "./presence"
import { closeOpenVoting, hasOpenVoting } from "./voting"
import { liveChange } from "../live-queue"
import { convokeSecondCall } from "../second-call"

// Mirrors backend transition-assembly, start/finish-agenda-item and
// get-assembly-events (F3-08, D-029).

const CONDUCT_STATUSES: ConductStatus[] = [
  "REGISTRATION",
  "IN_PROGRESS",
  "SUSPENDED",
  "FINISHED",
]

const TRANSITIONS: Record<AssemblyStatus, AssemblyStatus[]> = {
  DRAFT: ["CONVENED"],
  CONVENED: ["REGISTRATION"],
  REGISTRATION: ["IN_PROGRESS", "FINISHED"],
  IN_PROGRESS: ["SUSPENDED", "FINISHED"],
  SUSPENDED: ["IN_PROGRESS", "FINISHED"],
  FINISHED: [],
}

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

const itemsOf = (assemblyId: string) =>
  db()
    .agendaItems.filter((item) => item.assemblyId === assemblyId)
    .sort((a, b) => a.position - b.position)

function log(
  assembly: MockAssembly,
  type: AssemblyEventType,
  user: UserInfoModel,
  at: string,
  item?: MockAgendaItem,
  detail: AuditDetail = {}
) {
  const name = `${user.firstName} ${user.lastName}`.trim()
  const event = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    type,
    itemId: item?.id ?? null,
    itemTitle: item?.title ?? null,
    userId: user.id,
    userName: name || user.email,
    at,
  }
  db().assemblyEvents.push(event)
  // F4-04 (D-039): mirrored in the audit trail.
  recordEvent(event, detail)
}

function transitionEvent(
  from: AssemblyStatus,
  to: ConductStatus
): AssemblyEventType {
  if (to === "REGISTRATION") return "REGISTRATION_OPENED"
  if (to === "IN_PROGRESS") {
    return from === "SUSPENDED" ? "RESUMED" : "STARTED"
  }
  return to
}

const MESSAGES: Record<AssemblyEventType, string> = {
  REGISTRATION_OPENED: "Registro de asistencia abierto.",
  STARTED: "Asamblea iniciada.",
  SUSPENDED: "Asamblea suspendida.",
  RESUMED: "Asamblea reanudada.",
  FINISHED: "Asamblea finalizada.",
  ITEM_STARTED: "",
  ITEM_FINISHED: "",
  VOTING_OPENED: "",
  VOTING_CLOSED: "",
  PROPOSAL_ADDED: "",
  PROPOSAL_WITHDRAWN: "",
}

function finishItem(
  assembly: MockAssembly,
  item: MockAgendaItem,
  user: UserInfoModel,
  at: string
) {
  item.status = "FINISHED"
  item.finishedAt = at
  item.updatedAt = at
  const locks = !assembly.agendaLockedAt
  if (locks) {
    assembly.agendaLockedAt = at
    assembly.updatedAt = at
  }
  log(assembly, "ITEM_FINISHED", user, at, item)
  liveChange(assembly.id, "assembly")
  return locks
}

// POST /assemblies/:id/transition
export async function transition(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const body = await ctx.body<{ status?: unknown }>()
  const to = body.status as ConductStatus
  if (!CONDUCT_STATUSES.includes(to)) {
    const message = "El estado de la asamblea no es válido"
    throw Errors.validation([{ property: "status", message }])
  }
  const from = assembly.status
  if (!TRANSITIONS[from].includes(to)) {
    throw Errors.assemblyInvalidTransition(
      ASSEMBLY_STATUS_LABELS[from],
      ASSEMBLY_STATUS_LABELS[to]
    )
  }
  // F3-04 (D-031): the assembly deliberates only with quorum (art. 45).
  if (from === "REGISTRATION" && to === "IN_PROGRESS") {
    const current = quorumOf(assembly)
    if (!current.reached) {
      throw Errors.assemblyNoQuorum(quorumSummary(current))
    }
  }

  // F3-06/F3-09: suspending or finishing counts the open voting and ends
  // the presence check.
  if (to === "SUSPENDED" || to === "FINISHED") {
    closeOpenVoting(assembly, user)
    closeOpenVerification(assembly, user)
  }
  const at = new Date().toISOString()
  // F4-05 (D-043): closing the registration without quorum convenes the
  // second call (art. 41).
  const secondCall =
    from === "REGISTRATION" && to === "FINISHED" && !quorumOf(assembly).reached
      ? convokeSecondCall(assembly, at)
      : null
  if (to === "FINISHED") {
    const current = itemsOf(assembly.id).find(
      (item) => item.status === "IN_PROGRESS"
    )
    if (current) finishItem(assembly, current, user, at)
    assembly.finishedAt = at
  }
  if (to === "IN_PROGRESS") assembly.startedAt ??= at
  const type = transitionEvent(from, to)
  log(assembly, type, user, at)
  assembly.status = to
  assembly.updatedAt = at
  liveChange(assembly.id, "assembly")
  ctx.status = 200

  const noQuorum = to === "FINISHED" && from === "REGISTRATION"
  let message = noQuorum ? "Asamblea finalizada sin quórum." : MESSAGES[type]
  if (secondCall) {
    const when = secondCall.scheduledAt
    message +=
      ` Segunda convocatoria: ${formatAssemblyDate(when)}, ` +
      `${formatAssemblyTime(when)}`
  }
  return { id: assembly.id, message }
}

// GET /assemblies/:id/events
export async function events(ctx: MockContext): Promise<AssemblyEventModel[]> {
  const { assembly } = await load(ctx, "/asambleas/acceso")
  return db()
    .assemblyEvents.filter((event) => event.assemblyId === assembly.id)
    .map((event) => ({
      id: event.id,
      type: event.type,
      itemId: event.itemId,
      itemTitle: event.itemTitle,
      userId: event.userId,
      userName: event.userName,
      at: event.at,
    }))
}

// GET /assemblies/:id/audit (F4-04, D-039)
export async function audit(ctx: MockContext): Promise<AssemblyAuditModel> {
  const { assembly } = await load(ctx, "/asambleas/auditoria")
  return auditOf(assembly.id)
}

function findItem(assembly: MockAssembly, itemId: string) {
  const items = itemsOf(assembly.id)
  const item = items.find((candidate) => candidate.id === itemId)
  if (!item) throw Errors.agendaItemNotExists()
  if (assembly.status !== "IN_PROGRESS") {
    throw Errors.assemblyNotInProgress()
  }
  return { items, item }
}

// POST /assemblies/:id/agenda/:itemId/start: in order, one at a time.
export async function startItem(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const { items, item } = findItem(assembly, ctx.params.itemId)
  const current = items.find((other) => other.status === "IN_PROGRESS")
  if (current) throw Errors.agendaItemInProgress(current.position)
  if (item.status !== "PENDING") throw Errors.agendaItemStarted()
  const next = items.find((other) => other.status === "PENDING")
  if (next && next.id !== item.id) {
    throw Errors.agendaItemOutOfOrder(next.position)
  }

  const at = new Date().toISOString()
  item.status = "IN_PROGRESS"
  item.startedAt = at
  item.updatedAt = at
  log(assembly, "ITEM_STARTED", user, at, item)
  liveChange(assembly.id, "assembly")
  ctx.status = 200
  return { id: item.id, message: `Punto ${item.position} en curso.` }
}

// POST /assemblies/:id/agenda/:itemId/finish: the first one fixes the
// agenda (D-024).
export async function finishItemEndpoint(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const { item } = findItem(assembly, ctx.params.itemId)
  if (item.status !== "IN_PROGRESS") throw Errors.agendaItemNotInProgress()
  if (hasOpenVoting(assembly.id, item.id)) throw Errors.votingStillOpen()

  const locks = finishItem(assembly, item, user, new Date().toISOString())
  ctx.status = 200
  const message = locks
    ? `Punto ${item.position} terminado. El orden del día queda fijo.`
    : `Punto ${item.position} terminado.`
  return { id: item.id, message }
}
