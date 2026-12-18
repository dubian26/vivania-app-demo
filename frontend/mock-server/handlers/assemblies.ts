import { toScheduledAt } from "@/lib/assembly-schedule"
import {
  ASSEMBLY_STATUS_LABELS,
  ASSEMBLY_STATUSES,
  ASSEMBLY_TYPES,
  type AssemblyModel,
  type AssemblyStatus,
  type AssemblyType,
} from "@/models/assembly-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockAssembly } from "../seed"
import { db, findCondominiumById } from "../store"
import {
  buildRoll,
  lastDayToConvene,
  noticeDaysUntil,
  recipientsOf,
  sendNotices,
} from "./convocation"
import { paginate, readPage } from "../text"

// Mirrors backend application/assembly/* and domain/assembly (F2-01,
// F2-02): every query is scoped to the active condominium.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const TRANSITIONS: Record<AssemblyStatus, AssemblyStatus[]> = {
  DRAFT: ["CONVENED"],
  CONVENED: ["REGISTRATION"],
  REGISTRATION: ["IN_PROGRESS", "FINISHED"],
  IN_PROGRESS: ["SUSPENDED", "FINISHED"],
  SUSPENDED: ["IN_PROGRESS", "FINISHED"],
  FINISHED: [],
}

interface AssemblyInput {
  type: AssemblyType
  scheduledAt: Date
  location: string
}

async function scopedRequest(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  return condominiumId
}

function assembliesOf(condominiumId: string) {
  return db().assemblies.filter((a) => a.condominiumId === condominiumId)
}

function findAssembly(condominiumId: string, id: string) {
  const assemblies = assembliesOf(condominiumId)
  const assembly = assemblies.find((item) => item.id === id)
  if (!assembly) throw Errors.assemblyNotExists()
  return assembly
}

// Same messages as backend assembly.schema.ts.
function parseAssembly(raw: Record<string, unknown>): AssemblyInput {
  const messages: string[] = []
  const type = raw.type as AssemblyType
  if (!ASSEMBLY_TYPES.includes(type)) {
    messages.push("El tipo de asamblea no es válido")
  }

  const date = typeof raw.date === "string" ? raw.date : ""
  const validDate = DATE_RE.test(date)
  if (!validDate) messages.push("La fecha de la asamblea no es válida")

  const time = typeof raw.time === "string" ? raw.time : ""
  const validTime = TIME_RE.test(time)
  if (!validTime) messages.push("La hora debe tener formato HH:mm")

  const rawLocation = typeof raw.location === "string" ? raw.location : ""
  const location = rawLocation.trim()
  if (location.length < 3) {
    messages.push("El lugar de la asamblea es obligatorio")
  }
  if (location.length > 150) {
    messages.push("El lugar de la asamblea es demasiado largo")
  }

  if (messages.length > 0) {
    const details = messages.map((message) => ({ property: "", message }))
    throw Errors.validation(details)
  }

  const scheduledAt = toScheduledAt(date, time)
  if (Number.isNaN(scheduledAt.getTime())) {
    const message = "La fecha de la asamblea no es válida"
    throw Errors.validation([{ property: "date", message }])
  }
  return { type, scheduledAt, location }
}

function assertFuture(scheduledAt: Date) {
  if (scheduledAt.getTime() <= Date.now()) throw Errors.assemblyDateInPast()
}

const byDateDesc = (a: MockAssembly, b: MockAssembly) => {
  const byDate = b.scheduledAt.localeCompare(a.scheduledAt)
  if (byDate !== 0) return byDate
  return a.id.localeCompare(b.id)
}

// ---------------------------------------------------------------------------
// Endpoints

// GET /assemblies/search
export async function search(ctx: MockContext): Promise<Result<AssemblyModel>> {
  const condominiumId = await scopedRequest(ctx, "/asambleas/acceso")
  const page = readPage(ctx)
  const status = ctx.query.get("status")
  if (status && !ASSEMBLY_STATUSES.includes(status as AssemblyStatus)) {
    const message = "El estado no es válido"
    throw Errors.validation([{ property: "status", message }])
  }

  const assemblies = assembliesOf(condominiumId)
  const matching = assemblies.filter((a) => !status || a.status === status)
  const sorted = matching.sort(byDateDesc)
  return paginate(sorted, page)
}

// GET /assemblies/:id
export async function get(ctx: MockContext): Promise<AssemblyModel> {
  const condominiumId = await scopedRequest(ctx, "/asambleas/acceso")
  const assembly = findAssembly(condominiumId, ctx.params.id)
  // F4-05: the detail links the second call of a meeting (D-043).
  const second = assembliesOf(condominiumId).find(
    (a) => a.secondCallOf === assembly.id
  )
  return {
    ...assembly,
    secondCallOf: assembly.secondCallOf ?? null,
    secondCall: second
      ? { id: second.id, scheduledAt: second.scheduledAt }
      : null,
  }
}

// POST /assemblies: starts as a draft.
export async function create(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/asambleas/nuevo")
  const body = await ctx.body<Record<string, unknown>>()
  const input = parseAssembly(body)
  assertFuture(input.scheduledAt)

  const ts = new Date().toISOString()
  const assembly: MockAssembly = {
    id: crypto.randomUUID(),
    condominiumId,
    type: input.type,
    modality: "IN_PERSON",
    scheduledAt: input.scheduledAt.toISOString(),
    location: input.location,
    status: "DRAFT",
    convenedAt: null,
    startedAt: null,
    finishedAt: null,
    agendaLockedAt: null,
    secondCallOf: null,
    createdAt: ts,
    updatedAt: ts,
  }
  db().assemblies.push(assembly)

  return { id: assembly.id, message: "Asamblea creada como borrador." }
}

// PUT /assemblies: only drafts change.
export async function update(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/asambleas/editar")
  const body = await ctx.body<Record<string, unknown>>()
  const input = parseAssembly(body)
  const assembly = findAssembly(condominiumId, String(body.id ?? ""))
  if (assembly.status !== "DRAFT") throw Errors.assemblyNotDraft()
  assertFuture(input.scheduledAt)

  assembly.type = input.type
  assembly.scheduledAt = input.scheduledAt.toISOString()
  assembly.location = input.location
  assembly.updatedAt = new Date().toISOString()

  return { id: assembly.id, message: "Asamblea actualizada con éxito." }
}

// POST /assemblies/:id/convene: Borrador -> Convocada. Checks the notice
// days of the rules, freezes the roll and records the notices (D-025).
export async function convene(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/asambleas/convocar")
  const assembly = findAssembly(condominiumId, ctx.params.id)
  const allowed = TRANSITIONS[assembly.status].includes("CONVENED")
  if (!allowed) {
    const from = ASSEMBLY_STATUS_LABELS[assembly.status]
    const to = ASSEMBLY_STATUS_LABELS.CONVENED
    throw Errors.assemblyInvalidTransition(from, to)
  }
  const scheduledAt = new Date(assembly.scheduledAt)
  assertFuture(scheduledAt)

  const rules = findCondominiumById(condominiumId)?.rules
  const required =
    assembly.type === "ORDINARY"
      ? (rules?.ordinaryNoticeDays ?? 15)
      : (rules?.extraordinaryNoticeDays ?? 15)
  if (noticeDaysUntil(scheduledAt, new Date()) < required) {
    const lastDay = lastDayToConvene(scheduledAt, required)
    throw Errors.noticeTooShort(required, lastDay)
  }

  const roll = buildRoll(assembly)
  if (roll.length === 0) throw Errors.emptyRoll()
  const pending = roll.filter((unit) => unit.coefficient === 0).length
  if (pending > 0) throw Errors.pendingCoefficients(pending)

  const ts = new Date().toISOString()
  assembly.status = "CONVENED"
  assembly.convenedAt = ts
  assembly.updatedAt = ts
  db().rollUnits.push(...roll)
  const recipients = recipientsOf(roll)
  const notices = sendNotices(assembly.id, recipients)
  ctx.status = 200

  const sent = notices.filter((n) => n.status === "SENT").length
  return {
    id: assembly.id,
    message:
      `Asamblea convocada. Convocatoria enviada a ${sent} de ` +
      `${recipients.length} propietarios.`,
  }
}
