import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import type {
  RoleCreateModel,
  RoleModel,
  RoleScope,
  RoleUpdateModel,
} from "@/models/role-model"
import { authorize, requireContext } from "../access"
import { Errors } from "../errors"
import { requireUser, type MockContext } from "../http"
import { db, findRoleById, findRoleByName } from "../store"
import { containsTerm, paginate, readPage } from "../text"

// Same rules as backend create-role.schema.ts / update-role.schema.ts.
const NAME_RE = /^[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ0-9\s]+$/
const DESCRIPTION_RE = /^[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ0-9\s.,;:!?\-_@#$%&()/+=]+$/
const SCOPES: RoleScope[] = ["PLATFORM", "CONDOMINIUM"]

function checkName(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 3)
    return "El nombre debe tener al menos 3 caracteres"
  if (!NAME_RE.test(value)) return "El nombre contiene caracteres no válidos"
  return null
}

function checkDescription(value: unknown): string | null {
  if (value === undefined || value === "") return null
  if (typeof value !== "string" || !DESCRIPTION_RE.test(value))
    return "La descripción contiene caracteres no válidos"
  return null
}

function checkScope(value: unknown): string | null {
  if (value === undefined) return null
  const valid = SCOPES.includes(value as RoleScope)
  return valid ? null : "El alcance debe ser PLATFORM o CONDOMINIUM"
}

function validateRole(input: Partial<RoleCreateModel>, nameRequired: boolean) {
  const details: ErrorDetail[] = []
  const skipName = !nameRequired && input.name === undefined

  const nameError = skipName ? null : checkName(input.name)
  if (nameError) details.push({ property: "name", message: nameError })

  const descriptionError = checkDescription(input.description)
  if (descriptionError)
    details.push({ property: "description", message: descriptionError })

  const scopeError = checkScope(input.scope)
  if (scopeError) details.push({ property: "scope", message: scopeError })

  if (details.length > 0) throw Errors.validation(details)
}

/** Newest first, like the backend search (createdAt desc, id asc). */
function byNewest(a: RoleModel, b: RoleModel) {
  const byDate = b.createdAt.localeCompare(a.createdAt)
  if (byDate !== 0) return byDate
  return a.id.localeCompare(b.id)
}

function matchesRole(role: RoleModel, term: string | undefined) {
  if (!term) return true
  if (containsTerm(role.name, term)) return true
  return containsTerm(role.description ?? "", term)
}

// GET /roles?scope=PLATFORM|CONDOMINIUM (private). Feeds the role selectors.
export async function list(ctx: MockContext): Promise<RoleModel[]> {
  await requireUser(ctx)
  const scope = ctx.query.get("scope")

  const roles = db().roles
  const inScope = roles.filter((role) => !scope || role.scope === scope)
  return inScope.sort((a, b) => a.name.localeCompare(b.name, "es"))
}

// GET /roles/search?skip&take[&search] (private, /roles/acceso)
export async function search(ctx: MockContext): Promise<Result<RoleModel>> {
  const context = await requireContext(ctx)
  authorize(context, "/roles/acceso")
  const page = readPage(ctx)

  const matching = db().roles.filter((role) => matchesRole(role, page.term))
  const sorted = matching.sort(byNewest)
  return paginate(sorted, page)
}

// POST /roles (private, /roles/nuevo)
export async function create(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/roles/nuevo")

  const input = await ctx.body<RoleCreateModel>()
  validateRole(input, true)
  if (findRoleByName(input.name)) throw Errors.roleAlreadyExists()

  const ts = new Date().toISOString()
  const role: RoleModel = {
    id: crypto.randomUUID(),
    name: input.name,
    description: input.description || null,
    scope: input.scope ?? "PLATFORM",
    createdAt: ts,
    updatedAt: ts,
  }
  db().roles.push(role)
  db().rolePermissions.set(role.id, new Set())

  return { id: role.id, message: "Rol creado con éxito." }
}

// PUT /roles (private, /roles/editar)
export async function update(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/roles/editar")

  const input = await ctx.body<RoleUpdateModel>()
  validateRole(input, false)

  const role = findRoleById(input.id)
  if (!role) throw Errors.roleNotExists()

  const renamed = input.name !== undefined && input.name !== role.name
  if (renamed && findRoleByName(input.name!)) throw Errors.roleAlreadyExists()
  if (renamed) role.name = input.name!

  if (input.scope !== undefined) role.scope = input.scope
  if (input.description !== undefined)
    role.description = input.description || null

  role.updatedAt = new Date().toISOString()
  return { id: role.id, message: "Rol actualizado con éxito." }
}

/** Mirrors the FK failure of the backend: users or members use the role. */
function isRoleInUse(roleId: string) {
  const usedByUser = db().users.some((user) => user.roleId === roleId)
  if (usedByUser) return true
  return db().memberships.some((member) => member.roleId === roleId)
}

// DELETE /roles/:id (private, /roles/inactivar)
export async function remove(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/roles/inactivar")

  const id = ctx.params.id
  const role = findRoleById(id)
  if (!role) throw Errors.roleNotExists()
  if (isRoleInUse(id)) throw Errors.roleInUse()

  const remaining = db().roles.filter((item) => item.id !== id)
  db().roles = remaining
  db().rolePermissions.delete(id)

  return { id, message: "Rol eliminado con éxito." }
}
