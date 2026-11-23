import type { PermissionModel, PermissionType } from "@/models/permission-model"
import type { RoleModel } from "@/models/role-model"

// Mirrors the backend Prisma seed migrations (roles, admin user, permissions).
// Every seeded user shares the backend seed password.
export const SEED_PASSWORD = "Admin*123"

export const ROLE_ADMIN_ID = "a0000000-0000-4000-8000-000000000001"
export const ROLE_CLIENT_ID = "a0000000-0000-4000-8000-000000000002"

export interface MockUser {
  id: string
  email: string
  password: string
  firstName: string
  lastName: string
  roleId: string
  active: boolean
  emailVerified: boolean
  createdAt: string
  updatedAt: string
}

const now = () => new Date().toISOString()

export const seedRoles = (): RoleModel[] => {
  const ts = now()
  return [
    { id: ROLE_ADMIN_ID, name: "Administrador", description: "Rol con acceso total al sistema", createdAt: ts, updatedAt: ts },
    { id: ROLE_CLIENT_ID, name: "Cliente", description: "Rol Basico", createdAt: ts, updatedAt: ts },
  ]
}

const user = (n: number, email: string, firstName: string, lastName: string, roleId = ROLE_CLIENT_ID): MockUser => {
  const ts = now()
  return {
    id: `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    email,
    password: SEED_PASSWORD,
    firstName,
    lastName,
    roleId,
    active: true,
    emailVerified: true,
    createdAt: ts,
    updatedAt: ts,
  }
}

export const seedUsers = (): MockUser[] => [
  user(0, "root@admin.com", "Root", "Admin", ROLE_ADMIN_ID),
  user(1, "jose.salazar1@hotmail.com", "José", "Salazar"),
  user(2, "adriana.romero2@outlook.com", "Adriana", "Romero"),
  user(3, "manuel.espinoza3@hotmail.com", "Manuel", "Espinoza"),
]

const P = "b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a"

const perm = (
  suffix: string,
  path: string,
  title: string,
  type: PermissionType,
  icon: string,
  order: number,
  parent: string | null
): PermissionModel => {
  const ts = now()
  return {
    id: P + suffix,
    path,
    title,
    type,
    icon,
    order,
    active: true,
    parentId: parent ? P + parent : null,
    createdAt: ts,
    updatedAt: ts,
  }
}

export const seedPermissions = (): PermissionModel[] => [
  perm("0002", "/dashboard", "Dashboard", "MENU", "BarChart3", 5, null),
  perm("0001", "/administracion", "Administración", "MENU", "Settings", 10, null),
  perm("0003", "/usuarios", "Usuarios", "MENU", "Users", 1, "0001"),
  perm("0004", "/roles", "Roles", "MENU", "ShieldCheck", 5, "0001"),
  perm("0201", "/dashboard/acceso", "Acceso", "ACTION", "LogIn", 1, "0002"),
  perm("0301", "/usuarios/acceso", "Acceso", "ACTION", "LogIn", 1, "0003"),
  perm("0302", "/usuarios/nuevo", "Nuevo", "ACTION", "Plus", 3, "0003"),
  perm("0303", "/usuarios/editar", "Editar", "ACTION", "Edit", 5, "0003"),
  perm("0304", "/usuarios/inactivar", "Inactivar", "ACTION", "Trash2", 10, "0003"),
  perm("0401", "/roles/acceso", "Acceso", "ACTION", "LogIn", 1, "0004"),
  perm("0402", "/roles/nuevo", "Nuevo", "ACTION", "Plus", 3, "0004"),
  perm("0403", "/roles/editar", "Editar", "ACTION", "Edit", 5, "0004"),
  perm("0404", "/roles/inactivar", "Inactivar", "ACTION", "Trash2", 10, "0004"),
  perm("0405", "/roles/permisos", "Gestionar Permisos", "ACTION", "LockKeyhole", 15, "0004"),
  perm("0501", "/roles/permisos/acceso", "Acceso", "ACTION", "LogIn", 1, "0405"),
  perm("0502", "/roles/permisos/guardar", "Guardar", "ACTION", "Save", 3, "0405"),
  perm("0503", "/roles/permisos/editar-arbol", "Editar Árbol", "ACTION", "Settings2", 5, "0405"),
]

// roleId -> permission ids. Admin gets everything; Cliente only Dashboard.
export const seedRolePermissions = (permissions: PermissionModel[]) =>
  new Map<string, Set<string>>([
    [ROLE_ADMIN_ID, new Set(permissions.map((p) => p.id))],
    [ROLE_CLIENT_ID, new Set([P + "0002", P + "0201"])],
  ])
