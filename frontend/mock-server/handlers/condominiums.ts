import type {
  CondominiumModel,
  CondominiumRulesModel,
  MemberModel,
} from "@/models/condominium-model"
import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { findOrInvite, invitationMessage } from "../invite"
import { DEFAULT_RULES } from "../seed"
import { db, findCondominiumById, findMembership, findRoleById, findUserById } from "../store"

type CondominiumInput = Partial<Pick<CondominiumModel, "name" | "taxId" | "address" | "city" | "phone" | "email">>

const TAX_ID_RE = /^\d{6,15}(-\d)?$/
const PHONE_RE = /^\+?[\d\s-]{7,20}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const blankToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : (value as string | null | undefined)

// Same messages as backend condominium.schema.ts.
function validateCondominium(input: CondominiumInput, partial: boolean): CondominiumInput {
  const details: ErrorDetail[] = []
  const check = (property: keyof CondominiumInput, message: string | null) => {
    if (message) details.push({ property, message })
  }
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : undefined)
  const data: CondominiumInput = {
    name: text(input.name),
    taxId: text(input.taxId),
    address: text(input.address),
    city: text(input.city),
    phone: blankToNull(input.phone),
    email: blankToNull(input.email),
  }

  const required = (value: string | undefined) => !partial || value !== undefined
  if (required(data.name))
    check("name", !data.name || data.name.length < 3 ? "El nombre debe tener al menos 3 caracteres"
      : data.name.length > 100 ? "El nombre es demasiado largo" : null)
  if (required(data.taxId))
    check("taxId", !data.taxId || !TAX_ID_RE.test(data.taxId)
      ? "El NIT debe tener entre 6 y 15 dígitos y, opcionalmente, el dígito de verificación (ej. 900123456-1)" : null)
  if (required(data.address))
    check("address", !data.address || data.address.length < 5 ? "La dirección es demasiado corta"
      : data.address.length > 150 ? "La dirección es demasiado larga" : null)
  if (required(data.city))
    check("city", !data.city || data.city.length < 2 ? "La ciudad es demasiado corta"
      : data.city.length > 60 ? "La ciudad es demasiado larga" : null)
  if (data.phone) check("phone", PHONE_RE.test(data.phone) ? null : "El teléfono no es válido")
  if (data.email) check("email", EMAIL_RE.test(data.email) ? null : "El email no es válido.")

  if (details.length > 0) throw Errors.validation(details)
  return data
}

// GET /condominiums/search
export async function search(ctx: MockContext): Promise<Result<CondominiumModel>> {
  authorize(await requireContext(ctx), "/copropiedades/acceso")
  const skip = Math.max(0, Number(ctx.query.get("skip") ?? 0))
  const take = Math.min(100, Math.max(1, Number(ctx.query.get("take") ?? 10)))
  const term = ctx.query.get("search")?.trim().toLowerCase()

  const filtered = db()
    .condominiums.filter((c) => !term || [c.name, c.taxId, c.city].some((v) => v.toLowerCase().includes(term)))
    .sort((a, b) => a.name.localeCompare(b.name, "es"))

  return { totalRows: filtered.length, data: filtered.slice(skip, skip + take) }
}

// POST /condominiums
export async function create(ctx: MockContext): Promise<IdResult> {
  authorize(await requireContext(ctx), "/copropiedades/nuevo")
  const input = validateCondominium(await ctx.body<CondominiumInput>(), false)
  if (db().condominiums.some((c) => c.taxId === input.taxId)) throw Errors.taxIdAlreadyExists()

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
  authorize(await requireContext(ctx), "/copropiedades/editar")
  const body = await ctx.body<CondominiumInput & { id?: string; active?: boolean }>()
  const condominium = body.id ? findCondominiumById(body.id) : undefined
  if (!condominium) throw Errors.condominiumNotExists()

  const input = validateCondominium(body, true)
  if (input.taxId && input.taxId !== condominium.taxId && db().condominiums.some((c) => c.taxId === input.taxId))
    throw Errors.taxIdAlreadyExists()

  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) Object.assign(condominium, { [key]: value })
  }
  if (typeof body.active === "boolean") condominium.active = body.active
  condominium.updatedAt = new Date().toISOString()
  return { id: condominium.id, message: "Copropiedad actualizada con éxito." }
}

// DELETE /condominiums/:id — soft delete.
export async function deactivate(ctx: MockContext): Promise<IdResult> {
  authorize(await requireContext(ctx), "/copropiedades/inactivar")
  const condominium = findCondominiumById(ctx.params.id)
  if (!condominium) throw Errors.condominiumNotExists()
  condominium.active = false
  condominium.updatedAt = new Date().toISOString()
  return { id: condominium.id, message: "Copropiedad inactivada con éxito." }
}

// GET /condominiums/current/rules
export async function getRules(ctx: MockContext): Promise<CondominiumRulesModel> {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/reglamento/acceso")
  const condominium = findCondominiumById(condominiumId)
  if (!condominium) throw Errors.condominiumNotExists()
  return condominium.rules
}

const hasTwoDecimals = (value: number) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6

// PUT /condominiums/current/rules
export async function updateRules(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/reglamento/editar")
  const condominium = findCondominiumById(condominiumId)
  if (!condominium) throw Errors.condominiumNotExists()

  const body = await ctx.body<Partial<CondominiumRulesModel>>()
  const details: ErrorDetail[] = []
  const percent = (property: "quorumPercent" | "qualifiedMajorityPercent", label: string) => {
    const value = Number(body[property])
    if (!Number.isFinite(value)) details.push({ property, message: `${label} debe ser un número` })
    else if (value < 1) details.push({ property, message: `${label} debe ser mayor o igual a 1%` })
    else if (value > 100) details.push({ property, message: `${label} no puede superar el 100%` })
    else if (!hasTwoDecimals(value)) details.push({ property, message: `${label} admite máximo 2 decimales` })
    return value
  }
  const quorumPercent = percent("quorumPercent", "El quórum")
  const qualifiedMajorityPercent = percent("qualifiedMajorityPercent", "La mayoría calificada")
  const maxProxies = body.maxProxiesPerPerson === null || body.maxProxiesPerPerson === undefined
    ? null : Number(body.maxProxiesPerPerson)
  if (maxProxies !== null && (!Number.isInteger(maxProxies) || maxProxies < 1 || maxProxies > 50))
    details.push({ property: "maxProxiesPerPerson", message: "El máximo de poderes debe ser un entero entre 1 y 50" })
  if (body.votingBasis !== "COEFFICIENT" && body.votingBasis !== "UNIT")
    details.push({ property: "votingBasis", message: "La base de votación no es válida" })
  if (typeof body.delinquentCanVote !== "boolean")
    details.push({ property: "delinquentCanVote", message: "Indica si los morosos pueden votar" })
  if (details.length > 0) throw Errors.validation(details)
  if (qualifiedMajorityPercent <= 50)
    throw Errors.invalidRules("La mayoría calificada debe ser superior al 50%.")

  condominium.rules = {
    quorumPercent,
    qualifiedMajorityPercent,
    maxProxiesPerPerson: maxProxies,
    votingBasis: body.votingBasis!,
    delinquentCanVote: body.delinquentCanVote!,
  }
  condominium.updatedAt = new Date().toISOString()
  return { id: condominium.id, message: "Reglamento actualizado con éxito." }
}

// GET /condominiums/:id/members
export async function listMembers(ctx: MockContext): Promise<MemberModel[]> {
  authorize(await requireContext(ctx), "/copropiedades/miembros")
  if (!findCondominiumById(ctx.params.id)) throw Errors.condominiumNotExists()

  return db()
    .memberships.filter((m) => m.condominiumId === ctx.params.id)
    .map((m) => {
      const user = findUserById(m.userId)
      return {
        id: m.id,
        userId: m.userId,
        email: user?.email ?? "",
        fullName: user ? `${user.firstName} ${user.lastName}` : "Usuario eliminado",
        roleId: m.roleId,
        roleName: findRoleById(m.roleId)?.name ?? "",
        active: m.active,
        createdAt: m.createdAt,
      }
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))
}

const condominiumRole = (roleId: unknown) => {
  const role = typeof roleId === "string" ? findRoleById(roleId) : undefined
  if (!role || role.scope !== "CONDOMINIUM") throw Errors.membershipInvalidRole()
  return role
}

// POST /condominiums/:id/members
export async function addMember(ctx: MockContext): Promise<IdResult> {
  authorize(await requireContext(ctx), "/copropiedades/miembros")
  const condominium = findCondominiumById(ctx.params.id)
  if (!condominium) throw Errors.condominiumNotExists()

  const body = await ctx.body<{ email?: string; roleId?: string; firstName?: string; lastName?: string }>()
  if (!body.email || !EMAIL_RE.test(body.email))
    throw Errors.validation([{ property: "email", message: "El email no es válido." }])
  const role = condominiumRole(body.roleId)

  const { user, invited } = findOrInvite({ ...body, email: body.email })
  if (findMembership(user.id, condominium.id)) throw Errors.membershipAlreadyExists()

  const ts = new Date().toISOString()
  const id = crypto.randomUUID()
  db().memberships.push({
    id, userId: user.id, condominiumId: condominium.id, roleId: role.id, active: true, createdAt: ts, updatedAt: ts,
  })
  return { id, message: invitationMessage("Miembro agregado", invited) }
}

// PUT /condominiums/:id/members/:membershipId
export async function updateMember(ctx: MockContext): Promise<IdResult> {
  authorize(await requireContext(ctx), "/copropiedades/miembros")
  const membership = db().memberships.find(
    (m) => m.id === ctx.params.membershipId && m.condominiumId === ctx.params.id)
  if (!membership) throw Errors.membershipNotExists()

  const body = await ctx.body<{ roleId?: string; active?: boolean }>()
  if (body.roleId) membership.roleId = condominiumRole(body.roleId).id
  if (typeof body.active === "boolean") membership.active = body.active
  membership.updatedAt = new Date().toISOString()
  return { id: membership.id, message: "Miembro actualizado con éxito." }
}

// DELETE /condominiums/:id/members/:membershipId
export async function removeMember(ctx: MockContext): Promise<IdResult> {
  authorize(await requireContext(ctx), "/copropiedades/miembros")
  const index = db().memberships.findIndex(
    (m) => m.id === ctx.params.membershipId && m.condominiumId === ctx.params.id)
  if (index === -1) throw Errors.membershipNotExists()

  const [membership] = db().memberships.splice(index, 1)
  return { id: membership.id, message: "Miembro retirado de la copropiedad." }
}
