import type { PermissionModel, PermissionType } from "@/models/permission-model"
import type {
  CondominiumModel,
  CondominiumRulesModel,
} from "@/models/condominium-model"
import type { RoleModel } from "@/models/role-model"
import type { ResidentRelation, UnitType } from "@/models/unit-model"

// Mirrors the backend Prisma seed migrations (roles, admin user, permissions).
// Every seeded user shares the backend seed password.
export const SEED_PASSWORD = "Admin*123"

export const ROLE_ADMIN_ID = "a0000000-0000-4000-8000-000000000001"
export const ROLE_CLIENT_ID = "a0000000-0000-4000-8000-000000000002"
export const ROLE_CONDO_ADMIN_ID = "a0000000-0000-4000-8000-000000000003"
export const ROLE_OWNER_ID = "a0000000-0000-4000-8000-000000000004"
export const ROLE_RESIDENT_ID = "a0000000-0000-4000-8000-000000000005"

export const CONDO_ALMENDROS_ID = "d0000000-0000-4000-8000-000000000001"
export const CONDO_TORRE_ID = "d0000000-0000-4000-8000-000000000002"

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
    {
      id: ROLE_ADMIN_ID,
      name: "Administrador",
      description: "Rol con acceso total al sistema",
      scope: "PLATFORM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_CLIENT_ID,
      name: "Cliente",
      description: "Rol Basico",
      scope: "PLATFORM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_CONDO_ADMIN_ID,
      name: "Administrador de copropiedad",
      description:
        "Administra unidades, residentes y reglamento de la copropiedad",
      scope: "CONDOMINIUM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_OWNER_ID,
      name: "Propietario",
      description: "Propietario de una o varias unidades privadas",
      scope: "CONDOMINIUM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_RESIDENT_ID,
      name: "Residente",
      description: "Arrendatario o residente de una unidad privada",
      scope: "CONDOMINIUM",
      createdAt: ts,
      updatedAt: ts,
    },
  ]
}

const user = (
  n: number,
  email: string,
  firstName: string,
  lastName: string,
  roleId = ROLE_CLIENT_ID
): MockUser => {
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
  perm(
    "0001",
    "/administracion",
    "Administración",
    "MENU",
    "Settings",
    10,
    null
  ),
  perm("0003", "/usuarios", "Usuarios", "MENU", "Users", 1, "0001"),
  perm("0004", "/roles", "Roles", "MENU", "ShieldCheck", 5, "0001"),
  perm("0201", "/dashboard/acceso", "Acceso", "ACTION", "LogIn", 1, "0002"),
  perm("0301", "/usuarios/acceso", "Acceso", "ACTION", "LogIn", 1, "0003"),
  perm("0302", "/usuarios/nuevo", "Nuevo", "ACTION", "Plus", 3, "0003"),
  perm("0303", "/usuarios/editar", "Editar", "ACTION", "Edit", 5, "0003"),
  perm(
    "0304",
    "/usuarios/inactivar",
    "Inactivar",
    "ACTION",
    "Trash2",
    10,
    "0003"
  ),
  perm("0401", "/roles/acceso", "Acceso", "ACTION", "LogIn", 1, "0004"),
  perm("0402", "/roles/nuevo", "Nuevo", "ACTION", "Plus", 3, "0004"),
  perm("0403", "/roles/editar", "Editar", "ACTION", "Edit", 5, "0004"),
  perm("0404", "/roles/inactivar", "Inactivar", "ACTION", "Trash2", 10, "0004"),
  perm(
    "0405",
    "/roles/permisos",
    "Gestionar Permisos",
    "ACTION",
    "LockKeyhole",
    15,
    "0004"
  ),
  perm(
    "0501",
    "/roles/permisos/acceso",
    "Acceso",
    "ACTION",
    "LogIn",
    1,
    "0405"
  ),
  perm(
    "0502",
    "/roles/permisos/guardar",
    "Guardar",
    "ACTION",
    "Save",
    3,
    "0405"
  ),
  perm(
    "0503",
    "/roles/permisos/editar-arbol",
    "Editar Árbol",
    "ACTION",
    "Settings2",
    5,
    "0405"
  ),
  perm("0006", "/copropiedad", "Copropiedad", "MENU", "Building2", 7, null),
  perm(
    "0005",
    "/copropiedades",
    "Copropiedades",
    "MENU",
    "Building",
    0,
    "0001"
  ),
  perm("0007", "/unidades", "Unidades", "MENU", "DoorOpen", 1, "0006"),
  perm("0008", "/reglamento", "Reglamento", "MENU", "ScrollText", 5, "0006"),
  perm("0601", "/copropiedades/acceso", "Acceso", "ACTION", "LogIn", 1, "0005"),
  perm("0602", "/copropiedades/nuevo", "Nuevo", "ACTION", "Plus", 3, "0005"),
  perm("0603", "/copropiedades/editar", "Editar", "ACTION", "Edit", 5, "0005"),
  perm(
    "0604",
    "/copropiedades/inactivar",
    "Inactivar",
    "ACTION",
    "Trash2",
    10,
    "0005"
  ),
  perm(
    "0605",
    "/copropiedades/miembros",
    "Gestionar Miembros",
    "ACTION",
    "UsersRound",
    15,
    "0005"
  ),
  perm("0701", "/unidades/acceso", "Acceso", "ACTION", "LogIn", 1, "0007"),
  perm("0702", "/unidades/nuevo", "Nuevo", "ACTION", "Plus", 3, "0007"),
  perm("0703", "/unidades/editar", "Editar", "ACTION", "Edit", 5, "0007"),
  perm(
    "0704",
    "/unidades/inactivar",
    "Inactivar",
    "ACTION",
    "Trash2",
    10,
    "0007"
  ),
  perm(
    "0705",
    "/unidades/importar",
    "Importar",
    "ACTION",
    "Upload",
    12,
    "0007"
  ),
  perm(
    "0706",
    "/unidades/residentes",
    "Gestionar Residentes",
    "ACTION",
    "UsersRound",
    15,
    "0007"
  ),
  perm("0801", "/reglamento/acceso", "Acceso", "ACTION", "LogIn", 1, "0008"),
  perm("0802", "/reglamento/editar", "Editar", "ACTION", "Edit", 5, "0008"),
]

const DASHBOARD = [P + "0002", P + "0201"]
const CONDO_ADMIN = [
  ...DASHBOARD,
  ...[
    "0006",
    "0007",
    "0008",
    "0701",
    "0702",
    "0703",
    "0704",
    "0705",
    "0706",
    "0801",
    "0802",
  ].map((suffix) => P + suffix),
]

// roleId -> permission ids. Admin gets everything; Cliente, Propietario and
// Residente only Dashboard; the condominium admin gets the Copropiedad menu.
export const seedRolePermissions = (permissions: PermissionModel[]) =>
  new Map<string, Set<string>>([
    [ROLE_ADMIN_ID, new Set(permissions.map((p) => p.id))],
    [ROLE_CLIENT_ID, new Set(DASHBOARD)],
    [ROLE_CONDO_ADMIN_ID, new Set(CONDO_ADMIN)],
    [ROLE_OWNER_ID, new Set(DASHBOARD)],
    [ROLE_RESIDENT_ID, new Set(DASHBOARD)],
  ])

// ---------------------------------------------------------------------------
// Condominiums, units and memberships (same data as the backend migration
// 20261128140000_seed_demo_condominiums). Coefficients add up to 100%.

export interface MockMembership {
  id: string
  userId: string
  condominiumId: string
  roleId: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface MockUnit {
  id: string
  condominiumId: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface MockUnitResident {
  id: string
  unitId: string
  userId: string
  relation: ResidentRelation
  startDate: string | null
  endDate: string | null
  createdAt: string
  updatedAt: string
}

export const DEFAULT_RULES: CondominiumRulesModel = {
  quorumPercent: 50,
  qualifiedMajorityPercent: 70,
  maxProxiesPerPerson: null,
  votingBasis: "COEFFICIENT",
  delinquentCanVote: true,
}

export const seedCondominiums = (): CondominiumModel[] => {
  const ts = now()
  return [
    {
      id: CONDO_ALMENDROS_ID,
      name: "Conjunto Residencial Los Almendros",
      taxId: "900123456-1",
      address: "Calle 45 # 12-30",
      city: "Bogotá",
      phone: "6015551234",
      email: "admin@losalmendros.co",
      active: true,
      createdAt: ts,
      updatedAt: ts,
      rules: { ...DEFAULT_RULES },
    },
    {
      id: CONDO_TORRE_ID,
      name: "Edificio Torre Central",
      taxId: "900654321-7",
      address: "Carrera 7 # 72-15",
      city: "Medellín",
      phone: "6045559876",
      email: "administracion@torrecentral.co",
      active: true,
      createdAt: ts,
      updatedAt: ts,
      rules: { ...DEFAULT_RULES },
    },
  ]
}

const unit = (
  condominiumId: string,
  type: UnitType,
  tower: string,
  number: string,
  area: number,
  coefficient: number
): MockUnit => {
  const ts = now()
  return {
    id: crypto.randomUUID(),
    condominiumId,
    type,
    tower,
    number,
    area,
    coefficient,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  }
}

export const seedUnits = (): MockUnit[] => {
  const units: MockUnit[] = []
  // Los Almendros: 2 towers x 5 floors x 4 apartments (corner ones are bigger).
  for (const tower of [1, 2]) {
    for (let floor = 1; floor <= 5; floor++) {
      for (let apt = 1; apt <= 4; apt++) {
        const corner = apt === 1 || apt === 4
        units.push(
          unit(
            CONDO_ALMENDROS_ID,
            "APARTMENT",
            `Torre ${tower}`,
            String(floor * 100 + apt),
            corner ? 72.5 : 60,
            corner ? 2.735849 : 2.264151
          )
        )
      }
    }
  }
  // Torre Central: 4 commercial units + 12 offices.
  for (let n = 1; n <= 4; n++)
    units.push(
      unit(CONDO_TORRE_ID, "COMMERCIAL", "", String(100 + n), 80, 9.302326)
    )
  for (const floor of [2, 3]) {
    for (let n = 1; n <= 6; n++) {
      units.push(
        unit(
          CONDO_TORRE_ID,
          "OFFICE",
          "",
          String(floor * 100 + n),
          45,
          5.232558
        )
      )
    }
  }
  return units
}

const userId = (n: number) =>
  `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`

export const seedMemberships = (): MockMembership[] => {
  const ts = now()
  const membership = (
    n: number,
    condominiumId: string,
    roleId: string
  ): MockMembership => ({
    id: crypto.randomUUID(),
    userId: userId(n),
    condominiumId,
    roleId,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  })
  return [
    // José administers Los Almendros and owns an office in Torre Central.
    membership(1, CONDO_ALMENDROS_ID, ROLE_CONDO_ADMIN_ID),
    membership(1, CONDO_TORRE_ID, ROLE_OWNER_ID),
    membership(2, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(3, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
  ]
}

export const seedUnitResidents = (units: MockUnit[]): MockUnitResident[] => {
  const ts = now()
  const find = (condominiumId: string, tower: string, number: string) =>
    units.find(
      (u) =>
        u.condominiumId === condominiumId &&
        u.tower === tower &&
        u.number === number
    )!
  const resident = (n: number, target: MockUnit): MockUnitResident => ({
    id: crypto.randomUUID(),
    unitId: target.id,
    userId: userId(n),
    relation: "OWNER",
    startDate: null,
    endDate: null,
    createdAt: ts,
    updatedAt: ts,
  })
  return [
    resident(2, find(CONDO_ALMENDROS_ID, "Torre 1", "101")),
    resident(3, find(CONDO_ALMENDROS_ID, "Torre 1", "102")),
    resident(1, find(CONDO_TORRE_ID, "", "201")),
  ]
}
