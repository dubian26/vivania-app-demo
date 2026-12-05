import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import type {
  UserCreateRequest,
  UserModel,
  UserUpdateRequest,
} from "@/models/user-model"
import { authorize, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockUser } from "../seed"
import { db, findRoleById, findUserByEmail, findUserById } from "../store"
import { containsTerm, normalizeText, paginate, readPage } from "../text"
import { rules, validate } from "../validation"

const ADMIN_ROLE_NAME = "Administrador"

const CREATED_MESSAGE =
  "Usuario creado. Debe verificar su correo y elegir una contraseña " +
  "para activar la cuenta. (Demo: código 123456 en /activar-cuenta)"

const NO_FIELDS_MESSAGE = "Debe proporcionar al menos un campo para actualizar."

/** Same shape as backend User.toResult() (the password never travels). */
function toUserModel(user: MockUser): UserModel {
  const role = user.roleId ? findRoleById(user.roleId) : undefined
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    roleId: user.roleId,
    active: user.active,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roleName: role?.name,
  }
}

function matchesUser(user: MockUser, term: string | undefined) {
  if (!term) return true
  if (containsTerm(user.firstName, term)) return true
  if (containsTerm(user.lastName, term)) return true
  return containsTerm(user.email, term)
}

/** Newest first, like the backend search (createdAt desc, id asc). */
function byNewest(a: MockUser, b: MockUser) {
  const byDate = b.createdAt.localeCompare(a.createdAt)
  if (byDate !== 0) return byDate
  return a.id.localeCompare(b.id)
}

// GET /users?skip&take[&search] (private, /usuarios/acceso)
export async function search(ctx: MockContext): Promise<Result<UserModel>> {
  const context = await requireContext(ctx)
  authorize(context, "/usuarios/acceso")
  const page = readPage(ctx)

  const matching = db().users.filter((user) => matchesUser(user, page.term))
  const sorted = matching.sort(byNewest)
  const result = paginate(sorted, page)
  const data = result.data.map(toUserModel)
  return { totalRows: result.totalRows, data }
}

// POST /users (private, /usuarios/nuevo). The account stays inactive until
// the owner activates it with the OTP (always 123456 in demo mode).
export async function create(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/usuarios/nuevo")

  const input = validate<UserCreateRequest>(await ctx.body(), {
    email: rules.email(),
    firstName: rules.name("nombre"),
    lastName: rules.name("apellido"),
  })

  const email = normalizeText(input.email)
  if (findUserByEmail(email)) throw Errors.userAlreadyExists()

  // Optional: only platform staff get a platform role.
  const roleId = platformRoleId(input.roleId)

  const ts = new Date().toISOString()
  const user: MockUser = {
    id: crypto.randomUUID(),
    email,
    password: crypto.randomUUID(),
    firstName: input.firstName,
    lastName: input.lastName,
    roleId,
    active: false,
    emailVerified: false,
    createdAt: ts,
    updatedAt: ts,
  }
  db().users.push(user)
  db().otpSentAt.set(`${email}|ALTA_ADMIN`, Date.now())

  return { id: user.id, message: CREATED_MESSAGE }
}

// PATCH /users/:id (private). Like the backend, only the platform
// "Administrador" role may update users.
export async function update(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)

  const input = validate<Omit<UserUpdateRequest, "id">>(await ctx.body(), {
    firstName: rules.optional(rules.name("nombre")),
    lastName: rules.optional(rules.name("apellido")),
  })

  const hasName = input.firstName !== undefined || input.lastName !== undefined
  const hasFields =
    hasName || input.active !== undefined || input.roleId !== undefined
  if (!hasFields)
    throw Errors.validation([{ property: "", message: NO_FIELDS_MESSAGE }])

  const isAdmin = context.user.roleName === ADMIN_ROLE_NAME
  if (!isAdmin) throw Errors.userNotAuthorized()

  const user = findUserById(ctx.params.id)
  if (!user) throw Errors.userNotExists()

  if (input.firstName !== undefined) user.firstName = input.firstName
  if (input.lastName !== undefined) user.lastName = input.lastName

  // null removes the platform role (the user keeps only memberships).
  if (input.roleId !== undefined) user.roleId = platformRoleId(input.roleId)

  if (input.active !== undefined) {
    if (input.active && !user.emailVerified) throw Errors.emailNotVerified()
    user.active = input.active
  }

  user.updatedAt = new Date().toISOString()
  return { id: user.id, message: "Usuario actualizado." }
}

// Same rule as the backend: the platform role is optional and must have
// PLATFORM scope (condominium roles go through memberships).
function platformRoleId(roleId?: string | null): string | null {
  if (!roleId) return null

  const role = findRoleById(roleId)
  if (!role) throw Errors.roleNotExists()
  if (role.scope !== "PLATFORM") throw Errors.roleNotPlatform()

  return role.id
}
