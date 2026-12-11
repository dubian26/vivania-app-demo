import { proportionalCoefficients } from "@/lib/coefficients"
import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import {
  UNIT_TYPES,
  type CoefficientProposal,
  type MyUnitModel,
  type MyUnitsModel,
  type RecalculateCoefficientsResult,
  type ResidentRelation,
  type UnitImportResult,
  type UnitModel,
  type UnitResidentModel,
  type UnitResidentSummaryModel,
  type UnitSummaryModel,
  type UnitType,
} from "@/models/unit-model"
import {
  authorize,
  requireCondominiumId,
  requireContext,
  type RequestContext,
} from "../access"
import { parseCsv, toUnitRows } from "@/lib/csv"
import { Errors } from "../errors"
import { CSV_TYPES, readUpload } from "./uploads"
import type { MockContext } from "../http"
import { findOrInvite, invitationMessage } from "../invite"
import {
  ROLE_OWNER_ID,
  ROLE_RESIDENT_ID,
  type MockUnit,
  type MockUnitResident,
} from "../seed"
import { db, findCondominiumById, findMembership, findUserById } from "../store"
import {
  containsTerm,
  hasMaxDecimals,
  isEmail,
  normalizeText,
  paginate,
  readPage,
  round6,
  toNumber,
} from "../text"

// Mirrors backend application/unit/*: every query is scoped to the active
// condominium; coefficients are percentages with up to 6 decimals.

const TOLERANCE = 0.000001
const MAX_IMPORT_ROWS = 2000
const MAX_IMPORT_ERRORS = 50
const NUMBER_RE = /^[\p{L}\d\s\-_/.#]+$/u
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const RELATIONS: ResidentRelation[] = ["OWNER", "TENANT", "RESIDENT"]

interface UnitInput {
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
}

// ---------------------------------------------------------------------------
// Field validation (same messages as backend unit.schema.ts). Each function
// returns the error message or null.

function checkType(value: unknown): string | null {
  const valid = UNIT_TYPES.includes(value as UnitType)
  return valid ? null : "El tipo de unidad no es válido"
}

function checkTower(tower: string): string | null {
  if (tower.length > 30) return "La torre o bloque es demasiado largo"
  return null
}

function checkNumber(number: string): string | null {
  if (!number) return "El número de la unidad es obligatorio"
  if (number.length > 20) return "El número de la unidad es demasiado largo"
  if (!NUMBER_RE.test(number)) {
    return "El número de la unidad contiene caracteres no válidos"
  }
  return null
}

function checkArea(area: number): string | null {
  if (!Number.isFinite(area)) return "El área debe ser un número"
  if (area <= 0) return "El área debe ser mayor a 0"
  if (!hasMaxDecimals(area, 2)) return "El área admite máximo 2 decimales"
  return null
}

function checkCoefficient(coefficient: number): string | null {
  if (!Number.isFinite(coefficient)) return "El coeficiente debe ser un número"
  if (coefficient < 0) return "El coeficiente no puede ser negativo"
  if (coefficient > 100) return "El coeficiente no puede superar el 100%"
  if (!hasMaxDecimals(coefficient, 6)) {
    return "El coeficiente admite máximo 6 decimales"
  }
  return null
}

const asText = (value: unknown) => {
  const text = typeof value === "string" ? value : String(value ?? "")
  return text.trim()
}

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === ""

/**
 * Parses a unit payload. With `partial` only the present fields are
 * validated (PUT). Returns the parsed data and the list of messages.
 */
function parseUnit(raw: Record<string, unknown>, partial = false) {
  const errors: string[] = []
  const data: Partial<UnitInput> = {}
  const has = (key: string) => !partial || raw[key] !== undefined
  const report = (message: string | null) => {
    if (message) errors.push(message)
  }

  if (has("type")) {
    report(checkType(raw.type))
    data.type = raw.type as UnitType
  }

  if (has("tower")) {
    data.tower = asText(raw.tower)
    report(checkTower(data.tower))
  }

  if (has("number")) {
    data.number = asText(raw.number)
    report(checkNumber(data.number))
  }

  if (has("area")) {
    data.area = isBlank(raw.area) ? null : toNumber(raw.area)
    if (data.area !== null) report(checkArea(data.area))
  }

  if (has("coefficient")) {
    const coefficient = toNumber(raw.coefficient)
    report(checkCoefficient(coefficient))
    data.coefficient = round6(coefficient)
  }

  return { data, errors }
}

function throwIfInvalid(errors: string[]) {
  if (errors.length === 0) return

  const details = errors.map((message) => ({ property: "", message }))
  throw Errors.validation(details)
}

// ---------------------------------------------------------------------------
// Queries over the in-memory store.

function unitsOf(condominiumId: string) {
  return db().units.filter((unit) => unit.condominiumId === condominiumId)
}

/** Units are identified by (tower, number), case-insensitive. */
function unitKey(tower: string, number: string) {
  const towerKey = normalizeText(tower)
  const numberKey = normalizeText(number)
  return `${towerKey}|${numberKey}`
}

function sameKey(unit: MockUnit, tower: string, number: string) {
  const current = unitKey(unit.tower, unit.number)
  const other = unitKey(tower, number)
  return current === other
}

function sumCoefficients(units: Pick<MockUnit, "coefficient">[]) {
  const total = units.reduce((sum, unit) => sum + unit.coefficient, 0)
  return round6(total)
}

/** Sum of the active units' coefficients, optionally excluding one unit. */
function sumActive(condominiumId: string, excludeId?: string) {
  const units = unitsOf(condominiumId)
  const counted = units.filter((u) => u.active && u.id !== excludeId)
  return sumCoefficients(counted)
}

function assertWithinLimit(total: number) {
  if (total > 100 + TOLERANCE) throw Errors.coefficientOverflow(total)
}

function residentsOf(unitId: string) {
  return db().unitResidents.filter((resident) => resident.unitId === unitId)
}

function todayIso() {
  const now = new Date()
  const iso = now.toISOString()
  return iso.slice(0, 10)
}

// A link counts while it has no end date or the end date has not passed.
function isCurrent(resident: MockUnitResident, today: string) {
  if (!resident.endDate) return true
  const endDay = resident.endDate.slice(0, 10)
  return endDay >= today
}

/** People currently linked to the unit (ended links are history). */
function currentResidentsOf(unitId: string) {
  const today = todayIso()
  const residents = residentsOf(unitId)
  return residents.filter((resident) => isCurrent(resident, today))
}

function toResidentSummary(
  resident: MockUnitResident
): UnitResidentSummaryModel {
  const user = findUserById(resident.userId)
  const fullName = user
    ? `${user.firstName} ${user.lastName}`
    : "Usuario eliminado"

  return {
    id: resident.id,
    userId: resident.userId,
    fullName,
    relation: resident.relation,
  }
}

function toUnitModel(unit: MockUnit): UnitModel {
  const residents = currentResidentsOf(unit.id)
  const summaries = residents.map(toResidentSummary)
  return { ...unit, residents: summaries }
}

function residentMatches(resident: UnitResidentSummaryModel, term: string) {
  if (containsTerm(resident.fullName, term)) return true

  const user = findUserById(resident.userId)
  return user ? containsTerm(user.email, term) : false
}

function unitMatches(unit: UnitModel, term: string | undefined) {
  if (!term) return true
  if (containsTerm(unit.number, term)) return true
  if (containsTerm(unit.tower, term)) return true
  return unit.residents.some((resident) => residentMatches(resident, term))
}

type Sortable = Pick<UnitModel, "tower" | "number">

function compareUnits(a: Sortable, b: Sortable) {
  const byTower = a.tower.localeCompare(b.tower, "es")
  if (byTower !== 0) return byTower
  return a.number.localeCompare(b.number, "es", { numeric: true })
}

// Tenant first (like the backend): permissions depend on the role held in
// the active condominium.
function scoped(context: RequestContext, path: string) {
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  return condominiumId
}

async function scopedRequest(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  return scoped(context, path)
}

function findUnit(condominiumId: string, id: string) {
  const units = unitsOf(condominiumId)
  const unit = units.find((item) => item.id === id)
  if (!unit) throw Errors.unitNotExists()
  return unit
}

// ---------------------------------------------------------------------------
// Endpoints

// GET /units/search
export async function search(ctx: MockContext): Promise<Result<UnitModel>> {
  const condominiumId = await scopedRequest(ctx, "/unidades/acceso")
  const page = readPage(ctx)
  const type = ctx.query.get("type")

  const units = unitsOf(condominiumId)
  const models = units.map(toUnitModel)
  const ofType = models.filter((unit) => !type || unit.type === type)
  const matching = ofType.filter((unit) => unitMatches(unit, page.term))
  const sorted = matching.sort(compareUnits)

  return paginate(sorted, page)
}

function toMyUnit(
  unit: MockUnit,
  userId: string,
  today: string
): MyUnitModel | null {
  const residents = residentsOf(unit.id)
  const current = residents.filter((r) => isCurrent(r, today))
  const mine = current.find((r) => r.userId === userId)
  if (!mine) return null

  const others = current.filter((r) => r.userId !== userId)
  const summaries = others.map(toResidentSummary)
  return {
    id: unit.id,
    type: unit.type,
    tower: unit.tower,
    number: unit.number,
    area: unit.area,
    coefficient: unit.coefficient,
    relation: mine.relation,
    startDate: mine.startDate,
    others: summaries.map((other) => ({
      fullName: other.fullName,
      relation: other.relation,
    })),
  }
}

// GET /units/mine (F1-14): units linked to the current user, whatever the
// membership role.
export async function mine(ctx: MockContext): Promise<MyUnitsModel> {
  const context = await requireContext(ctx)
  const condominiumId = scoped(context, "/mis-unidades/acceso")
  const condominium = findCondominiumById(condominiumId)
  if (!condominium) throw Errors.condominiumNotExists()

  const today = todayIso()
  const units = unitsOf(condominiumId)
  const active = units.filter((unit) => unit.active)
  const sorted = active.sort(compareUnits)
  const userId = context.user.id
  const mapped = sorted.map((unit) => toMyUnit(unit, userId, today))
  const linked = mapped.filter((unit): unit is MyUnitModel => unit !== null)

  const owned = linked.filter((unit) => unit.relation === "OWNER")
  const { rules, ...info } = condominium
  return {
    condominium: {
      id: info.id,
      name: info.name,
      taxId: info.taxId,
      address: info.address,
      city: info.city,
      phone: info.phone,
      email: info.email,
    },
    rules,
    units: linked,
    ownedCoefficient: sumCoefficients(owned),
  }
}

// GET /units/summary
export async function summary(ctx: MockContext): Promise<UnitSummaryModel> {
  const condominiumId = await scopedRequest(ctx, "/unidades/acceso")
  const all = unitsOf(condominiumId)
  const active = all.filter((unit) => unit.active)

  const byType = new Map<UnitType, { count: number; coefficient: number }>()
  for (const unit of active) {
    const entry = byType.get(unit.type) ?? { count: 0, coefficient: 0 }
    entry.count++
    entry.coefficient = round6(entry.coefficient + unit.coefficient)
    byType.set(unit.type, entry)
  }

  const groups = [...byType].map(([type, value]) => ({ type, ...value }))
  const typeOrder = (type: UnitType) => UNIT_TYPES.indexOf(type)
  groups.sort((a, b) => typeOrder(a.type) - typeOrder(b.type))

  const area = active.reduce((sum, unit) => sum + (unit.area ?? 0), 0)
  const totalArea = Math.round(area * 100) / 100

  const pending = active.filter((unit) => unit.coefficient === 0)

  return {
    totalUnits: all.length,
    activeUnits: active.length,
    totalCoefficient: sumCoefficients(active),
    totalArea,
    pendingUnits: pending.length,
    byType: groups,
  }
}

// Same rules as backend application/unit/coefficient-proposal.ts.
function buildProposal(condominiumId: string): CoefficientProposal {
  const active = unitsOf(condominiumId).filter((unit) => unit.active)
  const models = active.map(toUnitModel)
  const sorted = models.sort(compareUnits)
  const withoutArea = sorted.filter((unit) => !unit.area)
  const missingArea = withoutArea.length

  const items = sorted.map((unit) => ({ id: unit.id, area: unit.area ?? 0 }))
  const canPropose = missingArea === 0
  const suggested = canPropose
    ? proportionalCoefficients(items)
    : new Map<string, number>()

  const rows = sorted.map((unit) => ({
    id: unit.id,
    type: unit.type,
    tower: unit.tower,
    number: unit.number,
    area: unit.area,
    currentCoefficient: unit.coefficient,
    suggestedCoefficient: suggested.get(unit.id) ?? null,
  }))

  const area = sorted.reduce((sum, unit) => sum + (unit.area ?? 0), 0)
  const totalArea = Math.round(area * 100) / 100
  const currentTotal = sumCoefficients(active)

  return { rows, totalArea, currentTotal, missingArea }
}

// GET /units/coefficients/proposal
export async function coefficientProposal(
  ctx: MockContext
): Promise<CoefficientProposal> {
  const condominiumId = await scopedRequest(ctx, "/unidades/editar")
  return buildProposal(condominiumId)
}

// POST /units/coefficients/recalculate
export async function recalculateCoefficients(
  ctx: MockContext
): Promise<RecalculateCoefficientsResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/editar")
  const proposal = buildProposal(condominiumId)
  if (proposal.rows.length === 0) throw Errors.noActiveUnits()
  if (proposal.missingArea > 0) throw Errors.missingArea(proposal.missingArea)

  const changes = proposal.rows.filter(
    (row) => row.suggestedCoefficient !== row.currentCoefficient
  )
  const updatedAt = new Date().toISOString()
  for (const row of changes) {
    const unit = findUnit(condominiumId, row.id)
    if (row.suggestedCoefficient === null) continue
    unit.coefficient = row.suggestedCoefficient
    unit.updatedAt = updatedAt
  }

  const updated = changes.length
  const label = updated === 1 ? "unidad actualizada" : "unidades actualizadas"
  return {
    updated,
    totalCoefficient: 100,
    message: `Coeficientes recalculados por área: ${updated} ${label}.`,
  }
}

// POST /units
export async function create(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/nuevo")
  const body = await ctx.body<Record<string, unknown>>()

  const { data, errors } = parseUnit(body)
  throwIfInvalid(errors)
  const input = data as UnitInput

  const units = unitsOf(condominiumId)
  const duplicated = units.some((u) => sameKey(u, input.tower, input.number))
  if (duplicated) throw Errors.unitAlreadyExists()

  const current = sumActive(condominiumId)
  const total = round6(current + input.coefficient)
  assertWithinLimit(total)

  const ts = new Date().toISOString()
  const unit: MockUnit = {
    id: crypto.randomUUID(),
    condominiumId,
    ...input,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  }
  db().units.push(unit)

  return { id: unit.id, message: "Unidad creada con éxito." }
}

// PUT /units
export async function update(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/editar")
  const body = await ctx.body<Record<string, unknown>>()
  const unit = findUnit(condominiumId, String(body.id ?? ""))

  const { data, errors } = parseUnit(body, true)
  throwIfInvalid(errors)

  const tower = data.tower ?? unit.tower
  const number = data.number ?? unit.number
  const others = unitsOf(condominiumId).filter((u) => u.id !== unit.id)
  const duplicated = others.some((u) => sameKey(u, tower, number))
  if (duplicated) throw Errors.unitAlreadyExists()

  const active = typeof body.active === "boolean" ? body.active : unit.active
  if (active) {
    const coefficient = data.coefficient ?? unit.coefficient
    const rest = sumActive(condominiumId, unit.id)
    assertWithinLimit(round6(rest + coefficient))
  }

  const updatedAt = new Date().toISOString()
  Object.assign(unit, data, { active, updatedAt })

  return { id: unit.id, message: "Unidad actualizada con éxito." }
}

// DELETE /units/:id — soft delete.
export async function deactivate(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/inactivar")
  const unit = findUnit(condominiumId, ctx.params.id)

  unit.active = false
  unit.updatedAt = new Date().toISOString()

  return { id: unit.id, message: "Unidad inactivada con éxito." }
}

function readCsvRows(data: Uint8Array): unknown[] {
  const text = new TextDecoder().decode(data)
  const file = toUnitRows(parseCsv(text))
  if (file.missingColumns.length > 0) {
    const missing = file.missingColumns.join(", ")
    throw Errors.invalidImport([
      {
        property: "archivo",
        message: `Faltan columnas obligatorias: ${missing}.`,
      },
    ])
  }
  return file.rows
}

function assertImportSize(rows: unknown) {
  if (!Array.isArray(rows) || rows.length === 0) {
    const message = "El archivo no contiene filas"
    throw Errors.validation([{ property: "rows", message }])
  }

  if (rows.length > MAX_IMPORT_ROWS) {
    const message = `El archivo admite máximo ${MAX_IMPORT_ROWS} unidades`
    throw Errors.validation([{ property: "rows", message }])
  }
}

/** Validates every row; any problem aborts the whole import. */
function parseImportRows(rows: unknown[]): UnitInput[] {
  const details: ErrorDetail[] = []
  const parsed: UnitInput[] = []
  const seen = new Map<string, number>()

  rows.forEach((raw, index) => {
    // Spreadsheet line: 1-based and after the header row.
    const line = index + 2
    const property = `fila ${line}`
    const record = (raw ?? {}) as Record<string, unknown>
    const { data, errors } = parseUnit(record)

    if (errors.length > 0) {
      for (const message of errors) details.push({ property, message })
      return
    }

    const input = data as UnitInput
    const key = unitKey(input.tower, input.number)
    const previous = seen.get(key)
    if (previous) {
      const message =
        "La unidad está repetida " + `(ya aparece en la fila ${previous}).`
      details.push({ property, message })
      return
    }

    seen.set(key, line)
    parsed.push(input)
  })

  if (details.length > 0) {
    const shown = details.slice(0, MAX_IMPORT_ERRORS)
    throw Errors.invalidImport(shown)
  }

  return parsed
}

// POST /units/import — all-or-nothing upsert by (tower, number).
export async function importUnits(ctx: MockContext): Promise<UnitImportResult> {
  ctx.status = 200
  const context = await requireContext(ctx)
  const condominiumId = scoped(context, "/unidades/importar")
  const { uploadKey } = await ctx.body<{ uploadKey?: string }>()
  if (!uploadKey) {
    const message = "Adjunta el archivo CSV."
    throw Errors.validation([{ property: "uploadKey", message }])
  }

  // The CSV comes through /uploads (FileUpload), as in the backend.
  const file = await readUpload(context, uploadKey, CSV_TYPES)
  const rows = readCsvRows(file.data)
  assertImportSize(rows)
  const parsed = parseImportRows(rows)

  // Final sum = active units not present in the file + every imported row.
  const existing = unitsOf(condominiumId)
  const keys = parsed.map((row) => unitKey(row.tower, row.number))
  const importedKeys = new Set(keys)
  const isUntouched = (unit: MockUnit) => {
    const key = unitKey(unit.tower, unit.number)
    return unit.active && !importedKeys.has(key)
  }
  const untouched = existing.filter(isUntouched)
  const untouchedSum = sumCoefficients(untouched)
  const importedSum = sumCoefficients(parsed)
  const totalCoefficient = round6(untouchedSum + importedSum)
  assertWithinLimit(totalCoefficient)

  let created = 0
  let updated = 0
  const ts = new Date().toISOString()

  for (const row of parsed) {
    const current = existing.find((u) => sameKey(u, row.tower, row.number))
    if (current) {
      Object.assign(current, row, { active: true, updatedAt: ts })
      updated++
      continue
    }

    db().units.push({
      id: crypto.randomUUID(),
      condominiumId,
      ...row,
      active: true,
      createdAt: ts,
      updatedAt: ts,
    })
    created++
  }

  // The CSV is not kept; with errors it stays so the user can retry.
  await file.release()

  const message =
    `Importación completada: ${created} unidades creadas y ` +
    `${updated} actualizadas.`

  return { created, updated, totalCoefficient, message }
}

function toResidentModel(resident: MockUnitResident): UnitResidentModel {
  const user = findUserById(resident.userId)

  return {
    id: resident.id,
    unitId: resident.unitId,
    userId: resident.userId,
    relation: resident.relation,
    startDate: resident.startDate,
    endDate: resident.endDate,
    email: user?.email ?? "",
    firstName: user?.firstName ?? "Usuario",
    lastName: user?.lastName ?? "eliminado",
    userActive: user?.active ?? false,
  }
}

// GET /units/:id/residents
export async function listResidents(
  ctx: MockContext
): Promise<UnitResidentModel[]> {
  const condominiumId = await scopedRequest(ctx, "/unidades/residentes")
  const unit = findUnit(condominiumId, ctx.params.id)
  const residents = residentsOf(unit.id)

  return residents.map(toResidentModel)
}

interface ResidentBody {
  email?: string
  relation?: ResidentRelation
  firstName?: string
  lastName?: string
  startDate?: string | null
}

function validateResident(body: ResidentBody) {
  const details: ErrorDetail[] = []

  if (!isEmail(body.email)) {
    details.push({ property: "email", message: "El email no es válido." })
  }

  const relationValid = body.relation && RELATIONS.includes(body.relation)
  if (!relationValid) {
    const message = "La relación con la unidad no es válida"
    details.push({ property: "relation", message })
  }

  if (body.startDate && !DATE_RE.test(body.startDate)) {
    const message = "La fecha de inicio no es válida"
    details.push({ property: "startDate", message })
  }

  if (details.length > 0) throw Errors.validation(details)
}

/** Gives the person access to the condominium (or reactivates it). */
function ensureMembership(
  userId: string,
  condominiumId: string,
  relation: ResidentRelation
) {
  const membership = findMembership(userId, condominiumId)
  if (membership) {
    membership.active = true
    return
  }

  const ts = new Date().toISOString()
  const roleId = relation === "OWNER" ? ROLE_OWNER_ID : ROLE_RESIDENT_ID
  db().memberships.push({
    id: crypto.randomUUID(),
    userId,
    condominiumId,
    roleId,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  })
}

// POST /units/:id/residents — also grants the condominium membership.
export async function addResident(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/residentes")
  const unit = findUnit(condominiumId, ctx.params.id)
  const body = await ctx.body<ResidentBody>()

  validateResident(body)
  const email = body.email!
  const relation = body.relation!

  const { user, invited } = findOrInvite({ ...body, email })
  // Ended links stay as history; only a current one blocks a new link.
  const residents = currentResidentsOf(unit.id)
  const linked = residents.some((resident) => resident.userId === user.id)
  if (linked) throw Errors.residentAlreadyExists()

  const ts = new Date().toISOString()
  const id = crypto.randomUUID()
  db().unitResidents.push({
    id,
    unitId: unit.id,
    userId: user.id,
    relation,
    startDate: body.startDate || null,
    endDate: null,
    createdAt: ts,
    updatedAt: ts,
  })
  ensureMembership(user.id, condominiumId, relation)

  const message = invitationMessage("Persona vinculada a la unidad", invited)
  return { id, message }
}

const ENDED_MESSAGE =
  "Relación finalizada; queda en el historial de la unidad. " +
  "La persona conserva su acceso a la copropiedad."

const SCHEDULED_MESSAGE =
  "Fin de la relación programado. Seguirá vigente hasta esa fecha."

// PATCH /units/:id/residents/:residentId/end — F1-08: the link is kept as
// history (the membership is not touched).
export async function endResident(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/unidades/residentes")
  const body = await ctx.body<{ endDate?: string }>()
  const endDate = body.endDate ?? ""
  if (!DATE_RE.test(endDate)) {
    const message = "La fecha de fin no es válida"
    throw Errors.validation([{ property: "endDate", message }])
  }

  const unit = findUnit(condominiumId, ctx.params.id)
  const residents = residentsOf(unit.id)
  const resident = residents.find((r) => r.id === ctx.params.residentId)
  if (!resident) throw Errors.residentNotExists()

  const today = todayIso()
  if (!isCurrent(resident, today)) throw Errors.residentAlreadyEnded()

  const startDay = resident.startDate?.slice(0, 10)
  if (startDay && endDate < startDay) throw Errors.endBeforeStart()

  resident.endDate = endDate
  resident.updatedAt = new Date().toISOString()

  const message = endDate > today ? SCHEDULED_MESSAGE : ENDED_MESSAGE
  return { id: resident.id, message }
}
