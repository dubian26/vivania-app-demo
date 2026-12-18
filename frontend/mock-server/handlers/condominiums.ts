import {
  LEGAL_ORDINARY_NOTICE_DAYS,
  type CondominiumModel,
  type CondominiumRulesModel,
  type MemberModel,
} from "@/models/condominium-model"
import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import {
  authorize,
  requireCondominiumId,
  requireContext,
  type RequestContext,
} from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { findOrInvite, invitationMessage } from "../invite"
import { DEFAULT_RULES, type MockMembership } from "../seed"
import {
  db,
  findCondominiumById,
  findMembership,
  findRoleById,
  findUserById,
} from "../store"
import {
  containsTerm,
  hasMaxDecimals,
  isEmail,
  paginate,
  readPage,
} from "../text"

type CondominiumFields = Pick<
  CondominiumModel,
  "name" | "taxId" | "address" | "city" | "phone" | "email"
>
type CondominiumInput = Partial<CondominiumFields>

const TAX_ID_RE = /^\d{6,15}(-\d)?$/
const PHONE_RE = /^\+?[\d\s-]{7,20}$/

const TAX_ID_MESSAGE =
  "El NIT debe tener entre 6 y 15 dígitos y, opcionalmente, el dígito " +
  "de verificación (ej. 900123456-1)"

// ---------------------------------------------------------------------------
// Field validation (same messages as backend condominium.schema.ts). Each
// function returns the error message or null.

function checkLength(
  value: string | undefined,
  min: number,
  max: number,
  messages: { short: string; long: string }
): string | null {
  if (!value || value.length < min) return messages.short
  if (value.length > max) return messages.long
  return null
}

function checkTaxId(value: string | undefined): string | null {
  if (!value) return TAX_ID_MESSAGE
  return TAX_ID_RE.test(value) ? null : TAX_ID_MESSAGE
}

function checkPhone(value: string): string | null {
  return PHONE_RE.test(value) ? null : "El teléfono no es válido"
}

function checkEmail(value: string): string | null {
  return isEmail(value) ? null : "El email no es válido."
}

const trimmed = (value: unknown) => {
  if (typeof value !== "string") return undefined
  return value.trim()
}

/** Optional text: "" becomes null so the field can be cleared. */
const optionalText = (value: unknown) => {
  const text = trimmed(value)
  if (text === "") return null
  return text as string | null | undefined
}

function validateCondominium(
  input: CondominiumInput,
  partial: boolean
): CondominiumInput {
  const data: CondominiumInput = {
    name: trimmed(input.name),
    taxId: trimmed(input.taxId),
    address: trimmed(input.address),
    city: trimmed(input.city),
    phone: optionalText(input.phone),
    email: optionalText(input.email),
  }

  const details: ErrorDetail[] = []
  const report = (property: string, message: string | null) => {
    if (message) details.push({ property, message })
  }
  const required = (value: unknown) => !partial || value !== undefined

  if (required(data.name)) {
    const message = checkLength(data.name, 3, 100, {
      short: "El nombre debe tener al menos 3 caracteres",
      long: "El nombre es demasiado largo",
    })
    report("name", message)
  }

  if (required(data.taxId)) {
    report("taxId", checkTaxId(data.taxId))
  }

  if (required(data.address)) {
    const message = checkLength(data.address, 5, 150, {
      short: "La dirección es demasiado corta",
      long: "La dirección es demasiado larga",
    })
    report("address", message)
  }

  if (required(data.city)) {
    const message = checkLength(data.city, 2, 60, {
      short: "La ciudad es demasiado corta",
      long: "La ciudad es demasiado larga",
    })
    report("city", message)
  }

  if (data.phone) report("phone", checkPhone(data.phone))
  if (data.email) report("email", checkEmail(data.email))

  if (details.length > 0) throw Errors.validation(details)
  return data
}

function taxIdInUse(taxId: string | undefined) {
  if (!taxId) return false
  return db().condominiums.some((item) => item.taxId === taxId)
}

function findCondominiumOrFail(id: string | undefined) {
  const condominium = id ? findCondominiumById(id) : undefined
  if (!condominium) throw Errors.condominiumNotExists()
  return condominium
}

async function authorizedRequest(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  authorize(context, path)
  return context
}

/** Tenant first (like the backend), then the permission. */
async function scopedRequest(ctx: MockContext, path: string) {
  const context: RequestContext = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  return condominiumId
}

// ---------------------------------------------------------------------------
// Condominiums

function condominiumMatches(item: CondominiumModel, term?: string) {
  if (!term) return true
  if (containsTerm(item.name, term)) return true
  if (containsTerm(item.taxId, term)) return true
  return containsTerm(item.city, term)
}

// GET /condominiums/search
export async function search(
  ctx: MockContext
): Promise<Result<CondominiumModel>> {
  await authorizedRequest(ctx, "/copropiedades/acceso")
  const page = readPage(ctx)

  const all = db().condominiums
  const matching = all.filter((item) => condominiumMatches(item, page.term))
  const sorted = matching.sort((a, b) => a.name.localeCompare(b.name, "es"))

  return paginate(sorted, page)
}

// POST /condominiums
export async function create(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/nuevo")
  const body = await ctx.body<CondominiumInput>()
  const input = validateCondominium(body, false)
  if (taxIdInUse(input.taxId)) throw Errors.taxIdAlreadyExists()

  const ts = new Date().toISOString()
  const condominium: CondominiumModel = {
    id: crypto.randomUUID(),
    name: input.name!,
    taxId: input.taxId!,
    address: input.address!,
    city: input.city!,
    phone: input.phone ?? null,
    email: input.email ?? null,
    active: true,
    createdAt: ts,
    updatedAt: ts,
    rules: { ...DEFAULT_RULES },
  }
  db().condominiums.push(condominium)

  return { id: condominium.id, message: "Copropiedad creada con éxito." }
}

// PUT /condominiums
export async function update(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/editar")
  type Body = CondominiumInput & { id?: string; active?: boolean }
  const body = await ctx.body<Body>()
  const condominium = findCondominiumOrFail(body.id)

  const input = validateCondominium(body, true)
  const taxIdChanged = input.taxId !== condominium.taxId
  if (taxIdChanged && taxIdInUse(input.taxId)) {
    throw Errors.taxIdAlreadyExists()
  }

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue
    Object.assign(condominium, { [key]: value })
  }
  if (typeof body.active === "boolean") condominium.active = body.active
  condominium.updatedAt = new Date().toISOString()

  return { id: condominium.id, message: "Copropiedad actualizada con éxito." }
}

// DELETE /condominiums/:id — soft delete.
export async function deactivate(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/inactivar")
  const condominium = findCondominiumOrFail(ctx.params.id)

  condominium.active = false
  condominium.updatedAt = new Date().toISOString()

  return { id: condominium.id, message: "Copropiedad inactivada con éxito." }
}

// ---------------------------------------------------------------------------
// Rules (reglamento) of the active condominium

// GET /condominiums/current/rules
export async function getRules(
  ctx: MockContext
): Promise<CondominiumRulesModel> {
  const condominiumId = await scopedRequest(ctx, "/reglamento/acceso")
  const condominium = findCondominiumOrFail(condominiumId)
  return condominium.rules
}

type PercentField = "quorumPercent" | "qualifiedMajorityPercent"

function checkPercent(value: number, label: string): string | null {
  if (!Number.isFinite(value)) return `${label} debe ser un número`
  if (value < 1) return `${label} debe ser mayor o igual a 1%`
  if (value > 100) return `${label} no puede superar el 100%`
  if (!hasMaxDecimals(value, 2)) return `${label} admite máximo 2 decimales`
  return null
}

function checkMaxProxies(value: number | null): string | null {
  if (value === null) return null

  const valid = Number.isInteger(value) && value >= 1 && value <= 50
  if (valid) return null
  return "El máximo de poderes debe ser un entero entre 1 y 50"
}

function parseRules(body: Partial<CondominiumRulesModel>) {
  const details: ErrorDetail[] = []
  const report = (property: string, message: string | null) => {
    if (message) details.push({ property, message })
  }

  const readPercent = (property: PercentField, label: string) => {
    const value = Number(body[property])
    report(property, checkPercent(value, label))
    return value
  }

  const quorumPercent = readPercent("quorumPercent", "El quórum")
  const qualifiedMajorityPercent = readPercent(
    "qualifiedMajorityPercent",
    "La mayoría calificada"
  )

  const rawProxies = body.maxProxiesPerPerson
  const noLimit = rawProxies === null || rawProxies === undefined
  const maxProxiesPerPerson = noLimit ? null : Number(rawProxies)
  report("maxProxiesPerPerson", checkMaxProxies(maxProxiesPerPerson))

  const basis = body.votingBasis
  const basisValid = basis === "COEFFICIENT" || basis === "UNIT"
  if (!basisValid) {
    report("votingBasis", "La base de votación no es válida")
  }

  if (typeof body.delinquentCanVote !== "boolean") {
    report("delinquentCanVote", "Indica si los morosos pueden votar")
  }

  // Same messages as backend update-rules.schema.ts (D-025).
  const ordinaryNoticeDays = Number(body.ordinaryNoticeDays)
  if (!Number.isInteger(ordinaryNoticeDays)) {
    report(
      "ordinaryNoticeDays",
      "La antelación de la ordinaria debe ser un número entero"
    )
  } else if (ordinaryNoticeDays < LEGAL_ORDINARY_NOTICE_DAYS) {
    report(
      "ordinaryNoticeDays",
      "La ordinaria se convoca con al menos 15 días calendario " +
        "(Ley 675, art. 39)"
    )
  } else if (ordinaryNoticeDays > 90) {
    report(
      "ordinaryNoticeDays",
      "La antelación de la ordinaria no puede superar 90 días"
    )
  }
  const extraordinaryNoticeDays = Number(body.extraordinaryNoticeDays)
  if (!Number.isInteger(extraordinaryNoticeDays)) {
    report(
      "extraordinaryNoticeDays",
      "La antelación de la extraordinaria debe ser un número entero"
    )
  } else if (extraordinaryNoticeDays < 1 || extraordinaryNoticeDays > 90) {
    report(
      "extraordinaryNoticeDays",
      "La antelación de la extraordinaria debe estar entre 1 y 90 días"
    )
  }

  if (details.length > 0) throw Errors.validation(details)

  if (qualifiedMajorityPercent <= 50) {
    const message = "La mayoría calificada debe ser superior al 50%."
    throw Errors.invalidRules(message)
  }

  const rules: CondominiumRulesModel = {
    quorumPercent,
    qualifiedMajorityPercent,
    maxProxiesPerPerson,
    votingBasis: basis!,
    delinquentCanVote: body.delinquentCanVote!,
    ordinaryNoticeDays,
    extraordinaryNoticeDays,
    // F4-05: optional so older clients keep working (D-043).
    saturdayIsBusinessDay: body.saturdayIsBusinessDay !== false,
  }
  return rules
}

// PUT /condominiums/current/rules
export async function updateRules(ctx: MockContext): Promise<IdResult> {
  const condominiumId = await scopedRequest(ctx, "/reglamento/editar")
  const condominium = findCondominiumOrFail(condominiumId)
  const body = await ctx.body<Partial<CondominiumRulesModel>>()

  condominium.rules = parseRules(body)
  condominium.updatedAt = new Date().toISOString()

  return { id: condominium.id, message: "Reglamento actualizado con éxito." }
}

// ---------------------------------------------------------------------------
// Members

function toMemberModel(membership: MockMembership): MemberModel {
  const user = findUserById(membership.userId)
  const role = findRoleById(membership.roleId)
  const fullName = user
    ? `${user.firstName} ${user.lastName}`
    : "Usuario eliminado"

  return {
    id: membership.id,
    userId: membership.userId,
    email: user?.email ?? "",
    fullName,
    roleId: membership.roleId,
    roleName: role?.name ?? "",
    active: membership.active,
    createdAt: membership.createdAt,
  }
}

function membersOf(condominiumId: string) {
  const all = db().memberships
  return all.filter((item) => item.condominiumId === condominiumId)
}

function findMemberOrFail(condominiumId: string, membershipId: string) {
  const members = membersOf(condominiumId)
  const membership = members.find((item) => item.id === membershipId)
  if (!membership) throw Errors.membershipNotExists()
  return membership
}

/** Only roles with CONDOMINIUM scope can be granted through memberships. */
function condominiumRole(roleId: unknown) {
  const role = typeof roleId === "string" ? findRoleById(roleId) : undefined
  if (!role || role.scope !== "CONDOMINIUM") {
    throw Errors.membershipInvalidRole()
  }
  return role
}

// GET /condominiums/:id/members
export async function listMembers(ctx: MockContext): Promise<MemberModel[]> {
  await authorizedRequest(ctx, "/copropiedades/miembros")
  const condominium = findCondominiumOrFail(ctx.params.id)

  const memberships = membersOf(condominium.id)
  const members = memberships.map(toMemberModel)
  return members.sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))
}

interface MemberBody {
  email?: string
  roleId?: string
  firstName?: string
  lastName?: string
}

// POST /condominiums/:id/members
export async function addMember(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/miembros")
  const condominium = findCondominiumOrFail(ctx.params.id)
  const body = await ctx.body<MemberBody>()

  if (!isEmail(body.email)) {
    const message = "El email no es válido."
    throw Errors.validation([{ property: "email", message }])
  }
  const role = condominiumRole(body.roleId)

  const { user, invited } = findOrInvite({ ...body, email: body.email })
  const existing = findMembership(user.id, condominium.id)
  if (existing) throw Errors.membershipAlreadyExists()

  const ts = new Date().toISOString()
  const id = crypto.randomUUID()
  db().memberships.push({
    id,
    userId: user.id,
    condominiumId: condominium.id,
    roleId: role.id,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  })

  const message = invitationMessage("Miembro agregado", invited)
  return { id, message }
}

// PUT /condominiums/:id/members/:membershipId
export async function updateMember(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/miembros")
  const { id, membershipId } = ctx.params
  const membership = findMemberOrFail(id, membershipId)
  const body = await ctx.body<{ roleId?: string; active?: boolean }>()

  if (body.roleId) {
    const role = condominiumRole(body.roleId)
    membership.roleId = role.id
  }
  const wasActive = membership.active
  if (typeof body.active === "boolean") membership.active = body.active
  membership.updatedAt = new Date().toISOString()

  const message = updateMemberMessage(wasActive, membership.active)
  return { id: membership.id, message }
}

// F0-10: inactive members keep role and units but cannot enter (D-011).
function updateMemberMessage(wasActive: boolean, active: boolean) {
  if (wasActive && !active) {
    return "Miembro inactivado: ya no puede entrar a la copropiedad."
  }
  if (!wasActive && active) {
    return "Miembro reactivado: puede volver a entrar a la copropiedad."
  }
  return "Miembro actualizado con éxito."
}

// DELETE /condominiums/:id/members/:membershipId
export async function removeMember(ctx: MockContext): Promise<IdResult> {
  await authorizedRequest(ctx, "/copropiedades/miembros")
  const { id, membershipId } = ctx.params
  const membership = findMemberOrFail(id, membershipId)

  const all = db().memberships
  const index = all.indexOf(membership)
  all.splice(index, 1)

  return { id: membership.id, message: "Miembro retirado de la copropiedad." }
}
