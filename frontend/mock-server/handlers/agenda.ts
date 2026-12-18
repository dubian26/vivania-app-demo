import {
  MAJORITY_TYPES,
  type AgendaItemModel,
  type AgendaModel,
  type AgendaVote,
  type MajorityType,
} from "@/models/agenda-model"
import type { IdResult } from "@/models/id-result"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { USUAL_AGENDA_ITEMS, type UsualItem } from "../agenda-usual"
import type { MockAgendaItem, MockAssembly } from "../seed"
import { db, findCondominiumById } from "../store"
import { ballotCodes, parseAnswers } from "../vote-answers"

// Mirrors backend application/assembly/*agenda* (F2-03, F2-04, F2-05):
// the assembly is looked up in the active condominium first, and the
// agenda changes until the first item of the assembly finishes.

const MAX_AGENDA_ITEMS = 50

async function loadAssembly(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return assembly
}

// D-024: editable until the first item finishes (F3-08 sets
// agendaLockedAt then) or the assembly ends.
const agendaEditable = (assembly: MockAssembly) =>
  assembly.status !== "FINISHED" && !assembly.agendaLockedAt

async function loadEditable(ctx: MockContext) {
  const assembly = await loadAssembly(ctx, "/asambleas/editar")
  if (!agendaEditable(assembly)) throw Errors.agendaLocked()
  return assembly
}

// F3-08: an item already started is not edited, moved or removed.
const isStarted = (item: MockAgendaItem) => item.status !== "PENDING"

const itemsOf = (assemblyId: string) =>
  db()
    .agendaItems.filter((item) => item.assemblyId === assemblyId)
    .sort((a, b) => a.position - b.position)

const toModel = (item: MockAgendaItem): AgendaItemModel => ({
  id: item.id,
  position: item.position,
  title: item.title,
  description: item.description,
  vote: item.vote,
  options: ballotCodes(item.vote),
  status: item.status,
  startedAt: item.startedAt,
  finishedAt: item.finishedAt,
})

const titleKey = (title: string) =>
  title
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()

// Same messages as backend agenda.schema.ts.
function parseItem(raw: Record<string, unknown>): UsualItem {
  const messages: string[] = []
  const title = typeof raw.title === "string" ? raw.title.trim() : ""
  if (title.length < 3) messages.push("El título del punto es obligatorio")
  if (title.length > 200) {
    messages.push("El título del punto es demasiado largo")
  }

  const rawDescription =
    typeof raw.description === "string" ? raw.description : ""
  if (rawDescription.length > 1000) {
    messages.push("La descripción es demasiado larga")
  }
  const description = rawDescription.trim() || null

  let vote: AgendaVote | null = null
  if (raw.vote && typeof raw.vote === "object") {
    const rawVote = raw.vote as Record<string, unknown>
    const question =
      typeof rawVote.question === "string" ? rawVote.question.trim() : ""
    if (question.length < 5) {
      messages.push("La pregunta de la votación es obligatoria")
    }
    if (question.length > 300) {
      messages.push("La pregunta de la votación es demasiado larga")
    }
    const majority = rawVote.majority as MajorityType
    if (!MAJORITY_TYPES.includes(majority)) {
      messages.push("La mayoría requerida no es válida")
    }
    const answers = parseAnswers(rawVote.options)
    messages.push(...answers.messages)
    // F5-02 (D-044): secret instead of nominal.
    const secret = rawVote.secret === true
    vote = { question, majority, options: answers.options, secret }
  }

  if (messages.length > 0) {
    const details = messages.map((message) => ({ property: "", message }))
    throw Errors.validation(details)
  }
  return { title, description, vote }
}

function renumber(items: MockAgendaItem[]) {
  const ts = new Date().toISOString()
  items.forEach((item, index) => {
    if (item.position === index + 1) return
    item.position = index + 1
    item.updatedAt = ts
  })
}

function newItem(
  assemblyId: string,
  position: number,
  data: UsualItem
): MockAgendaItem {
  const ts = new Date().toISOString()
  return {
    ...data,
    vote: data.vote ? { ...data.vote } : null,
    id: crypto.randomUUID(),
    assemblyId,
    position,
    status: "PENDING",
    startedAt: null,
    finishedAt: null,
    createdAt: ts,
    updatedAt: ts,
  }
}

// ---------------------------------------------------------------------------
// Endpoints

// GET /assemblies/:id/agenda
export async function get(ctx: MockContext): Promise<AgendaModel> {
  const assembly = await loadAssembly(ctx, "/asambleas/acceso")
  const condominium = findCondominiumById(assembly.condominiumId)
  return {
    assemblyId: assembly.id,
    editable: agendaEditable(assembly),
    qualifiedMajorityPercent: condominium?.rules.qualifiedMajorityPercent ?? 70,
    items: itemsOf(assembly.id).map(toModel),
  }
}

// POST /assemblies/:id/agenda: adds at the end.
export async function create(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadEditable(ctx)
  const input = parseItem(await ctx.body<Record<string, unknown>>())
  const items = itemsOf(assembly.id)
  if (items.length >= MAX_AGENDA_ITEMS) {
    throw Errors.agendaTooLong(MAX_AGENDA_ITEMS)
  }

  const item = newItem(assembly.id, items.length + 1, input)
  db().agendaItems.push(item)
  return { id: item.id, message: "Punto agregado al orden del día." }
}

// PUT /assemblies/:id/agenda/:itemId
export async function update(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadEditable(ctx)
  const input = parseItem(await ctx.body<Record<string, unknown>>())
  const item = itemsOf(assembly.id).find((i) => i.id === ctx.params.itemId)
  if (!item) throw Errors.agendaItemNotExists()
  if (isStarted(item)) throw Errors.agendaItemStarted()

  Object.assign(item, input, { updatedAt: new Date().toISOString() })
  return { id: item.id, message: "Punto actualizado." }
}

// DELETE /assemblies/:id/agenda/:itemId: renumbers the rest (D-024).
export async function remove(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadEditable(ctx)
  const id = ctx.params.itemId
  const items = itemsOf(assembly.id)
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw Errors.agendaItemNotExists()
  if (isStarted(item)) throw Errors.agendaItemStarted()

  const store = db()
  store.agendaItems = store.agendaItems.filter((item) => item.id !== id)
  renumber(items.filter((item) => item.id !== id))
  return { id, message: "Punto eliminado del orden del día." }
}

// PUT /assemblies/:id/agenda/order: every item, once.
export async function reorder(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadEditable(ctx)
  const body = await ctx.body<{ itemIds?: unknown }>()
  const itemIds = Array.isArray(body.itemIds) ? body.itemIds.map(String) : []
  const items = itemsOf(assembly.id)
  const byId = new Map(items.map((item) => [item.id, item]))
  const unique = new Set(itemIds)
  const sameItems =
    unique.size === itemIds.length &&
    unique.size === items.length &&
    itemIds.every((id) => byId.has(id))
  if (!sameItems) throw Errors.agendaOrderMismatch()
  const moved = items.some(
    (item) => isStarted(item) && itemIds[item.position - 1] !== item.id
  )
  if (moved) throw Errors.agendaItemStarted()

  renumber(itemIds.map((id) => byId.get(id)!))
  ctx.status = 200
  return { id: assembly.id, message: "Orden del día actualizado." }
}

// POST /assemblies/:id/agenda/usual-items (F2-05): missing ones first.
export async function addUsualItems(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadEditable(ctx)
  const items = itemsOf(assembly.id)
  const present = new Set(items.map((item) => titleKey(item.title)))
  const missing = USUAL_AGENDA_ITEMS.filter(
    (usual) => !present.has(titleKey(usual.title))
  )
  if (missing.length === 0) throw Errors.usualItemsPresent()
  if (items.length + missing.length > MAX_AGENDA_ITEMS) {
    throw Errors.agendaTooLong(MAX_AGENDA_ITEMS)
  }

  // F3-08: first, but after any item already started (D-029).
  const started = items.filter(isStarted)
  const added = missing.map((usual, index) =>
    newItem(assembly.id, started.length + index + 1, usual)
  )
  const rest = items.filter((item) => !isStarted(item))
  renumber([...started, ...added, ...rest])
  db().agendaItems.push(...added)

  const count = added.length
  return {
    id: assembly.id,
    message:
      count === 1
        ? "Se agregó 1 punto habitual."
        : `Se agregaron ${count} puntos habituales.`,
  }
}
