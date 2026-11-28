import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import {
  UNIT_TYPES,
  type ResidentRelation,
  type UnitImportResult,
  type UnitModel,
  type UnitResidentModel,
  type UnitSummaryModel,
  type UnitType,
} from "@/models/unit-model"
import { authorize, requireCondominiumId, requireContext, type RequestContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { findOrInvite, invitationMessage } from "../invite"
import { ROLE_OWNER_ID, ROLE_RESIDENT_ID, type MockUnit } from "../seed"
import { db, findMembership, findUserById } from "../store"

// Mirrors backend application/unit/*: every query is scoped to the active
// condominium; coefficients are percentages with up to 6 decimals.

const TOLERANCE = 0.000001
const MAX_IMPORT_ROWS = 2000
const NUMBER_RE = /^[\p{L}\d\s\-_/.#]+$/u
const RELATIONS: ResidentRelation[] = ["OWNER", "TENANT", "RESIDENT"]

const round6 = (value: number) => Math.round(value * 1_000_000) / 1_000_000
const maxDecimals = (value: number, decimals: number) => {
  const factor = 10 ** decimals
  return Math.abs(Math.round(value * factor) - value * factor) < 1e-6
}
const toNumber = (value: unknown) =>
  typeof value === "string" ? Number(value.trim().replace(",", ".")) : Number(value)

interface UnitInput {
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
}

/** Returns the parsed unit or the list of messages (same as backend unitFields). */
function parseUnit(raw: Record<string, unknown>, partial = false): { data: Partial<UnitInput>; errors: string[] } {
  const errors: string[] = []
  const data: Partial<UnitInput> = {}
  const has = (key: string) => !partial || raw[key] !== undefined

  if (has("type")) {
    if (UNIT_TYPES.includes(raw.type as UnitType)) data.type = raw.type as UnitType
    else errors.push("El tipo de unidad no es válido")
  }
  if (has("tower")) {
    const tower = typeof raw.tower === "string" ? raw.tower.trim() : ""
    if (tower.length > 30) errors.push("La torre o bloque es demasiado largo")
    data.tower = tower
  }
  if (has("number")) {
    const number = typeof raw.number === "string" ? raw.number.trim() : String(raw.number ?? "").trim()
    if (!number) errors.push("El número de la unidad es obligatorio")
    else if (number.length > 20) errors.push("El número de la unidad es demasiado largo")
    else if (!NUMBER_RE.test(number)) errors.push("El número de la unidad contiene caracteres no válidos")
    data.number = number
  }
  if (has("area")) {
    if (raw.area === null || raw.area === undefined || raw.area === "") data.area = null
    else {
      const area = toNumber(raw.area)
      if (!Number.isFinite(area)) errors.push("El área debe ser un número")
      else if (area <= 0) errors.push("El área debe ser mayor a 0")
      else if (!maxDecimals(area, 2)) errors.push("El área admite máximo 2 decimales")
      data.area = area
    }
  }
  if (has("coefficient")) {
    const coefficient = toNumber(raw.coefficient)
    if (!Number.isFinite(coefficient)) errors.push("El coeficiente debe ser un número")
    else if (coefficient <= 0) errors.push("El coeficiente debe ser mayor a 0")
    else if (coefficient > 100) errors.push("El coeficiente no puede superar el 100%")
    else if (!maxDecimals(coefficient, 6)) errors.push("El coeficiente admite máximo 6 decimales")
    data.coefficient = round6(coefficient)
  }
  return { data, errors }
}

const unitsOf = (condominiumId: string) => db().units.filter((u) => u.condominiumId === condominiumId)

const sameKey = (unit: MockUnit, tower: string, number: string) =>
  unit.tower.toLowerCase() === tower.toLowerCase() && unit.number.toLowerCase() === number.toLowerCase()

const sumActive = (condominiumId: string, excludeId?: string) =>
  round6(unitsOf(condominiumId)
    .filter((u) => u.active && u.id !== excludeId)
    .reduce((sum, u) => sum + u.coefficient, 0))

const toUnitModel = (unit: MockUnit): UnitModel => ({
  ...unit,
  residents: db()
    .unitResidents.filter((r) => r.unitId === unit.id)
    .map((r) => {
      const user = findUserById(r.userId)
      return {
        id: r.id,
        userId: r.userId,
        fullName: user ? `${user.firstName} ${user.lastName}` : "Usuario eliminado",
        relation: r.relation,
      }
    }),
})

// Tenant first (like the backend): permissions depend on the role held in
// the active condominium.
function scoped(context: RequestContext, path: string) {
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  return condominiumId
}

function findUnit(condominiumId: string, id: string) {
  const unit = db().units.find((u) => u.id === id && u.condominiumId === condominiumId)
  if (!unit) throw Errors.unitNotExists()
  return unit
}

// GET /units/search
export async function search(ctx: MockContext): Promise<Result<UnitModel>> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/acceso")
  const skip = Math.max(0, Number(ctx.query.get("skip") ?? 0))
  const take = Math.min(100, Math.max(1, Number(ctx.query.get("take") ?? 10)))
  const type = ctx.query.get("type")
  const term = ctx.query.get("search")?.trim().toLowerCase()

  const filtered = unitsOf(condominiumId)
    .map(toUnitModel)
    .filter((u) => !type || u.type === type)
    .filter((u) => !term
      || u.number.toLowerCase().includes(term)
      || u.tower.toLowerCase().includes(term)
      || u.residents.some((r) => {
        const user = findUserById(r.userId)
        return r.fullName.toLowerCase().includes(term) || user?.email.toLowerCase().includes(term)
      }))
    .sort((a, b) => a.tower.localeCompare(b.tower, "es")
      || a.number.localeCompare(b.number, "es", { numeric: true }))

  return { totalRows: filtered.length, data: filtered.slice(skip, skip + take) }
}

// GET /units/summary
export async function summary(ctx: MockContext): Promise<UnitSummaryModel> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/acceso")
  const all = unitsOf(condominiumId)
  const active = all.filter((u) => u.active)

  const byType = new Map<UnitType, { count: number; coefficient: number }>()
  for (const unit of active) {
    const entry = byType.get(unit.type) ?? { count: 0, coefficient: 0 }
    entry.count++
    entry.coefficient = round6(entry.coefficient + unit.coefficient)
    byType.set(unit.type, entry)
  }

  return {
    totalUnits: all.length,
    activeUnits: active.length,
    totalCoefficient: round6(active.reduce((sum, u) => sum + u.coefficient, 0)),
    totalArea: Math.round(active.reduce((sum, u) => sum + (u.area ?? 0), 0) * 100) / 100,
    byType: [...byType].map(([type, value]) => ({ type, ...value }))
      .sort((a, b) => UNIT_TYPES.indexOf(a.type) - UNIT_TYPES.indexOf(b.type)),
  }
}

// POST /units
export async function create(ctx: MockContext): Promise<IdResult> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/nuevo")
  const { data, errors } = parseUnit(await ctx.body<Record<string, unknown>>())
  if (errors.length > 0) throw Errors.validation(errors.map((message) => ({ property: "", message })))
  const input = data as UnitInput

  if (unitsOf(condominiumId).some((u) => sameKey(u, input.tower, input.number))) throw Errors.unitAlreadyExists()
  const total = round6(sumActive(condominiumId) + input.coefficient)
  if (total > 100 + TOLERANCE) throw Errors.coefficientOverflow(total)

  const ts = new Date().toISOString()
  const unit: MockUnit = { id: crypto.randomUUID(), condominiumId, ...input, active: true, createdAt: ts, updatedAt: ts }
  db().units.push(unit)
  return { id: unit.id, message: "Unidad creada con éxito." }
}

// PUT /units
export async function update(ctx: MockContext): Promise<IdResult> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/editar")
  const body = await ctx.body<Record<string, unknown>>()
  const unit = findUnit(condominiumId, String(body.id ?? ""))

  const { data, errors } = parseUnit(body, true)
  if (errors.length > 0) throw Errors.validation(errors.map((message) => ({ property: "", message })))

  const tower = data.tower ?? unit.tower
  const number = data.number ?? unit.number
  if (unitsOf(condominiumId).some((u) => u.id !== unit.id && sameKey(u, tower, number)))
    throw Errors.unitAlreadyExists()

  const active = typeof body.active === "boolean" ? body.active : unit.active
  if (active) {
    const total = round6(sumActive(condominiumId, unit.id) + (data.coefficient ?? unit.coefficient))
    if (total > 100 + TOLERANCE) throw Errors.coefficientOverflow(total)
  }

  Object.assign(unit, data, { active, updatedAt: new Date().toISOString() })
  return { id: unit.id, message: "Unidad actualizada con éxito." }
}

// DELETE /units/:id — soft delete.
export async function deactivate(ctx: MockContext): Promise<IdResult> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/inactivar")
  const unit = findUnit(condominiumId, ctx.params.id)
  unit.active = false
  unit.updatedAt = new Date().toISOString()
  return { id: unit.id, message: "Unidad inactivada con éxito." }
}

// POST /units/import — all-or-nothing upsert by (tower, number).
export async function importUnits(ctx: MockContext): Promise<UnitImportResult> {
  ctx.status = 200
  const condominiumId = scoped(await requireContext(ctx), "/unidades/importar")
  const { rows } = await ctx.body<{ rows?: unknown[] }>()
  if (!Array.isArray(rows) || rows.length === 0)
    throw Errors.validation([{ property: "rows", message: "El archivo no contiene filas" }])
  if (rows.length > MAX_IMPORT_ROWS)
    throw Errors.validation([{ property: "rows", message: `El archivo admite máximo ${MAX_IMPORT_ROWS} unidades` }])

  const details: ErrorDetail[] = []
  const parsed: UnitInput[] = []
  const seen = new Map<string, number>()

  rows.forEach((raw, index) => {
    const line = index + 2
    const { data, errors } = parseUnit((raw ?? {}) as Record<string, unknown>)
    if (errors.length > 0) {
      for (const message of errors) details.push({ property: `fila ${line}`, message })
      return
    }
    const input = data as UnitInput
    const key = `${input.tower.toLowerCase()}|${input.number.toLowerCase()}`
    const previous = seen.get(key)
    if (previous) {
      details.push({ property: `fila ${line}`, message: `La unidad está repetida (ya aparece en la fila ${previous}).` })
      return
    }
    seen.set(key, line)
    parsed.push(input)
  })
  if (details.length > 0) throw Errors.invalidImport(details.slice(0, 50))

  const existing = unitsOf(condominiumId)
  const untouched = existing
    .filter((u) => u.active && !parsed.some((row) => sameKey(u, row.tower, row.number)))
    .reduce((sum, u) => sum + u.coefficient, 0)
  const totalCoefficient = round6(untouched + parsed.reduce((sum, row) => sum + row.coefficient, 0))
  if (totalCoefficient > 100 + TOLERANCE) throw Errors.coefficientOverflow(totalCoefficient)

  let created = 0
  let updated = 0
  const ts = new Date().toISOString()
  for (const row of parsed) {
    const current = existing.find((u) => sameKey(u, row.tower, row.number))
    if (current) {
      Object.assign(current, row, { active: true, updatedAt: ts })
      updated++
    } else {
      db().units.push({ id: crypto.randomUUID(), condominiumId, ...row, active: true, createdAt: ts, updatedAt: ts })
      created++
    }
  }

  return {
    created,
    updated,
    totalCoefficient,
    message: `Importación completada: ${created} unidades creadas y ${updated} actualizadas.`,
  }
}

// GET /units/:id/residents
export async function listResidents(ctx: MockContext): Promise<UnitResidentModel[]> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/residentes")
  const unit = findUnit(condominiumId, ctx.params.id)

  return db()
    .unitResidents.filter((r) => r.unitId === unit.id)
    .map((r) => {
      const user = findUserById(r.userId)
      return {
        id: r.id,
        unitId: r.unitId,
        userId: r.userId,
        relation: r.relation,
        startDate: r.startDate,
        endDate: r.endDate,
        email: user?.email ?? "",
        firstName: user?.firstName ?? "Usuario",
        lastName: user?.lastName ?? "eliminado",
        userActive: user?.active ?? false,
      }
    })
}

// POST /units/:id/residents — also grants the condominium membership.
export async function addResident(ctx: MockContext): Promise<IdResult> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/residentes")
  const unit = findUnit(condominiumId, ctx.params.id)
  const body = await ctx.body<{
    email?: string; relation?: ResidentRelation; firstName?: string; lastName?: string; startDate?: string | null
  }>()

  const details: ErrorDetail[] = []
  if (!body.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))
    details.push({ property: "email", message: "El email no es válido." })
  if (!body.relation || !RELATIONS.includes(body.relation))
    details.push({ property: "relation", message: "La relación con la unidad no es válida" })
  if (body.startDate && !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate))
    details.push({ property: "startDate", message: "La fecha de inicio no es válida" })
  if (details.length > 0) throw Errors.validation(details)

  const { user, invited } = findOrInvite({ ...body, email: body.email! })
  if (db().unitResidents.some((r) => r.unitId === unit.id && r.userId === user.id))
    throw Errors.residentAlreadyExists()

  const ts = new Date().toISOString()
  const id = crypto.randomUUID()
  db().unitResidents.push({
    id, unitId: unit.id, userId: user.id, relation: body.relation!,
    startDate: body.startDate || null, endDate: null, createdAt: ts, updatedAt: ts,
  })

  const membership = findMembership(user.id, condominiumId)
  if (membership) membership.active = true
  else {
    db().memberships.push({
      id: crypto.randomUUID(), userId: user.id, condominiumId,
      roleId: body.relation === "OWNER" ? ROLE_OWNER_ID : ROLE_RESIDENT_ID,
      active: true, createdAt: ts, updatedAt: ts,
    })
  }

  return { id, message: invitationMessage("Persona vinculada a la unidad", invited) }
}

// DELETE /units/:id/residents/:residentId
export async function removeResident(ctx: MockContext): Promise<IdResult> {
  const condominiumId = scoped(await requireContext(ctx), "/unidades/residentes")
  const unit = findUnit(condominiumId, ctx.params.id)
  const index = db().unitResidents.findIndex((r) => r.id === ctx.params.residentId && r.unitId === unit.id)
  if (index === -1) throw Errors.residentNotExists()

  const [resident] = db().unitResidents.splice(index, 1)
  return { id: resident.id, message: "Persona desvinculada de la unidad." }
}
