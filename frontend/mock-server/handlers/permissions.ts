import type { ErrorDetail } from "@/models/error-model"
import type { IdResult } from "@/models/id-result"
import type {
  PermissionCreateModel,
  PermissionModel,
  PermissionSaveRoleModel,
  PermissionType,
} from "@/models/permission-model"
import { authorize, requireContext } from "../access"
import { Errors } from "../errors"
import { requireUser, type MockContext } from "../http"
import { db, findRoleById } from "../store"

// Same rules as backend create-permission.schema.ts.
const PATH_RE = /^\/[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/
const TYPES: PermissionType[] = ["MENU", "ACTION"]
const EDIT_TREE = "/roles/permisos/editar-arbol"

const PATH_MESSAGE =
  'El path debe comenzar con "/" y contener solo letras minúsculas, ' +
  'números y "-"'

function validatePermission(input: Partial<PermissionCreateModel>) {
  const details: ErrorDetail[] = []

  const pathValid = typeof input.path === "string" && PATH_RE.test(input.path)
  if (!pathValid) details.push({ property: "path", message: PATH_MESSAGE })

  const title = typeof input.title === "string" ? input.title : ""
  if (title.length < 1)
    details.push({ property: "title", message: "El título es obligatorio." })

  const typeValid = TYPES.includes(input.type as PermissionType)
  if (!typeValid) {
    const message = "El tipo debe ser MENU o ACTION."
    details.push({ property: "type", message })
  }

  if (details.length > 0) throw Errors.validation(details)
}

const findPermission = (id: string) =>
  db().permissions.find((permission) => permission.id === id)

const countChildren = (id: string) => {
  const children = db().permissions.filter((p) => p.parentId === id)
  return children.length
}

// GET /permissions (private): full catalog, flat, ordered by `order`.
export async function listAll(ctx: MockContext): Promise<PermissionModel[]> {
  await requireUser(ctx)
  const copy = [...db().permissions]
  return copy.sort((a, b) => a.order - b.order)
}

// GET /permissions/role/:roleId (private). Needed by the protected layout
// to build the sidebar menu right after login.
export async function listByRole(ctx: MockContext): Promise<PermissionModel[]> {
  await requireUser(ctx)
  const assigned =
    db().rolePermissions.get(ctx.params.roleId) ?? new Set<string>()
  return db().permissions.filter((p) => assigned.has(p.id))
}

// GET /permissions/me (private): effective permissions in the active
// condominium (platform role + membership role). Drives the menu.
export async function listMine(ctx: MockContext): Promise<PermissionModel[]> {
  return (await requireContext(ctx)).permissions
}

// POST /permissions/role/:roleId (private, /roles/permisos/guardar)
export async function saveRolePermissions(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/roles/permisos/guardar")

  const roleId = ctx.params.roleId
  const input = await ctx.body<Partial<PermissionSaveRoleModel>>()
  if (!Array.isArray(input.permissionIds)) {
    const message = "Los permisos deben enviarse como una lista de IDs."
    throw Errors.validation([{ property: "permissionIds", message }])
  }

  if (!findRoleById(roleId)) throw Errors.roleNotExists()

  const known = input.permissionIds.filter((id) => findPermission(id))
  db().rolePermissions.set(roleId, new Set(known))

  const message = "Permisos del rol actualizados con éxito."
  return { id: roleId, message }
}

// POST /permissions (private, /roles/permisos/editar-arbol)
export async function create(ctx: MockContext): Promise<PermissionModel> {
  const context = await requireContext(ctx)
  authorize(context, EDIT_TREE)

  const input = await ctx.body<PermissionCreateModel>()
  validatePermission(input)

  const ts = new Date().toISOString()
  const permission: PermissionModel = {
    id: crypto.randomUUID(),
    path: input.path,
    title: input.title,
    type: input.type,
    icon: input.icon ?? null,
    order: input.order ?? 0,
    active: input.active ?? true,
    parentId: input.parentId ?? null,
    createdAt: ts,
    updatedAt: ts,
  }
  db().permissions.push(permission)
  return permission
}

// PUT /permissions/:id (private, /roles/permisos/editar-arbol)
export async function update(ctx: MockContext): Promise<PermissionModel> {
  const context = await requireContext(ctx)
  authorize(context, EDIT_TREE)

  const input = await ctx.body<PermissionCreateModel>()
  validatePermission(input)

  const permission = findPermission(ctx.params.id)
  if (!permission) throw Errors.permissionNotExists()

  const pathChanged = permission.path !== input.path
  if (pathChanged && countChildren(permission.id) > 0)
    throw Errors.permissionHasChildren()

  permission.path = input.path
  permission.title = input.title
  permission.type = input.type
  permission.icon = input.icon ?? null
  permission.order = input.order ?? permission.order
  permission.active = input.active ?? permission.active
  permission.parentId = input.parentId ?? permission.parentId
  permission.updatedAt = new Date().toISOString()
  return permission
}

// DELETE /permissions/:id (private, /roles/permisos/editar-arbol)
export async function remove(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, EDIT_TREE)

  const id = ctx.params.id
  if (!findPermission(id)) throw Errors.permissionNotExists()
  if (countChildren(id) > 0) throw Errors.permissionHasChildren()

  const remaining = db().permissions.filter((p) => p.id !== id)
  db().permissions = remaining
  for (const assigned of db().rolePermissions.values()) assigned.delete(id)

  return { id, message: "Permiso eliminado con éxito." }
}
