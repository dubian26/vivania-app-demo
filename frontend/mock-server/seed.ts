import type { ProposalModel } from "@/models/proposal-model"
import type {
  MinutesApproval,
  MinutesStatus,
  SignerRole,
} from "@/models/minutes-model"
import type { PermissionModel, PermissionType } from "@/models/permission-model"
import type {
  CondominiumModel,
  CondominiumRulesModel,
} from "@/models/condominium-model"
import type { RoleModel } from "@/models/role-model"
import type {
  AgendaItemStatus,
  AgendaVote,
} from "@/models/agenda-model"
import type { AttendeeModel } from "@/models/desk-model"
import type {
  BallotChoice,
  VerificationModel,
  VotingModel,
} from "@/models/presence-model"
import type {
  AssemblyEventModel,
  AssemblyModel,
} from "@/models/assembly-model"
import type {
  AssemblyDocumentModel,
  ProxyModel,
} from "@/models/assembly-files-model"
import { USUAL_AGENDA_ITEMS } from "./agenda-usual"
import type { ResidentRelation, UnitType } from "@/models/unit-model"

// Mirrors the backend Prisma seed migrations (roles, admin user, permissions).
// Every seeded user shares the backend seed password.
export const SEED_PASSWORD = "Admin*123"
// Bump when the seed changes: the Redis key includes it, so deployments
// with a new seed start from fresh data instead of an old snapshot.
export const MOCK_SEED_VERSION = 19

export const ROLE_ADMIN_ID = "a0000000-0000-4000-8000-000000000001"
export const ROLE_CONDO_ADMIN_ID = "a0000000-0000-4000-8000-000000000003"
export const ROLE_OWNER_ID = "a0000000-0000-4000-8000-000000000004"
export const ROLE_RESIDENT_ID = "a0000000-0000-4000-8000-000000000005"
// F1-13: assembly roles (migration 20261205200000_assembly_roles_my_units).
export const ROLE_DESK_OPERATOR_ID = "a0000000-0000-4000-8000-000000000006"
export const ROLE_MODERATOR_ID = "a0000000-0000-4000-8000-000000000007"

export const CONDO_ALMENDROS_ID = "d0000000-0000-4000-8000-000000000001"
export const CONDO_TORRE_ID = "d0000000-0000-4000-8000-000000000002"

export interface MockUser {
  id: string
  email: string
  password: string
  firstName: string
  lastName: string
  // Platform role (staff only). Null for residents/owners: their access
  // comes from memberships.
  roleId: string | null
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
      name: "Webadmin",
      description: "Rol con acceso total al sistema",
      scope: "PLATFORM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_CONDO_ADMIN_ID,
      name: "Administrador",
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
    {
      id: ROLE_DESK_OPERATOR_ID,
      name: "Operador de mesa",
      description:
        "Registra la asistencia en la mesa de la asamblea (QR personal)",
      scope: "CONDOMINIUM",
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: ROLE_MODERATOR_ID,
      name: "Moderador",
      description: "Conduce la asamblea: orden del día, votaciones y quórum",
      scope: "CONDOMINIUM",
      createdAt: ts,
      updatedAt: ts,
    },
  ]
}

/**
 * - active: can log in.
 * - inactive: verified but deactivated by an administrator.
 * - pending: created by an admin, waiting for activation (OTP 123456 in
 *   /activar-cuenta).
 */
type SeedUserStatus = "active" | "inactive" | "pending"

const user = (
  n: number,
  email: string,
  firstName: string,
  lastName: string,
  roleId: string | null = null,
  status: SeedUserStatus = "active"
): MockUser => {
  const ts = now()
  const id = String(n).padStart(12, "0")
  return {
    id: `c0000000-0000-4000-8000-${id}`,
    email,
    password: SEED_PASSWORD,
    firstName,
    lastName,
    roleId,
    active: status === "active",
    emailVerified: status !== "pending",
    createdAt: ts,
    updatedAt: ts,
  }
}

// Users 0-3 mirror the backend migrations; 4+ exist only in demo mode so
// the users table paginates and each role has someone to log in with.
// Every seeded password is SEED_PASSWORD.
export const seedUsers = (): MockUser[] => [
  user(0, "root@admin.com", "Root", "Admin", ROLE_ADMIN_ID),
  user(1, "jose.salazar1@hotmail.com", "José", "Salazar"),
  user(2, "adriana.romero2@outlook.com", "Adriana", "Romero"),
  user(3, "manuel.espinoza3@hotmail.com", "Manuel", "Espinoza"),
  user(4, "laura.gomez4@gmail.com", "Laura", "Gómez", ROLE_ADMIN_ID),
  user(5, "carlos.ramirez5@gmail.com", "Carlos", "Ramírez"),
  user(6, "valentina.castro6@gmail.com", "Valentina", "Castro"),
  user(7, "andres.morales7@outlook.com", "Andrés", "Morales"),
  user(8, "camila.herrera8@gmail.com", "Camila", "Herrera"),
  user(9, "santiago.vargas9@hotmail.com", "Santiago", "Vargas"),
  user(10, "daniela.rojas10@gmail.com", "Daniela", "Rojas"),
  user(11, "felipe.mendoza11@outlook.com", "Felipe", "Mendoza"),
  user(12, "natalia.ortiz12@gmail.com", "Natalia", "Ortiz"),
  user(13, "juan.pineda13@hotmail.com", "Juan", "Pineda"),
  user(14, "sofia.restrepo14@gmail.com", "Sofía", "Restrepo"),
  user(15, "mateo.cardenas15@outlook.com", "Mateo", "Cárdenas"),
  user(16, "isabella.torres16@gmail.com", "Isabella", "Torres"),
  user(17, "diego.quintero17@hotmail.com", "Diego", "Quintero"),
  user(18, "paula.jimenez18@gmail.com", "Paula", "Jiménez", null, "inactive"),
  user(19, "ricardo.lopez19@gmail.com", "Ricardo", "López", null, "pending"),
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
  perm("0009", "/mis-unidades", "Mis unidades", "MENU", "House", 0, "0006"),
  perm("0901", "/mis-unidades/acceso", "Acceso", "ACTION", "LogIn", 1, "0009"),
  // F2-10/F2-11: owners and holders see their assemblies and their QR.
  perm("0011", "/mis-asambleas", "Mis asambleas", "MENU", "QrCode", 0, "0006"),
  perm("1101", "/mis-asambleas/acceso", "Acceso", "ACTION", "LogIn", 1, "0011"),
  // F2-01/F2-02: assemblies of the active condominium.
  perm("0010", "/asambleas", "Asambleas", "MENU", "CalendarCheck", 3, "0006"),
  perm("1001", "/asambleas/acceso", "Acceso", "ACTION", "LogIn", 1, "0010"),
  perm("1002", "/asambleas/nuevo", "Nuevo", "ACTION", "Plus", 3, "0010"),
  perm("1003", "/asambleas/editar", "Editar", "ACTION", "Edit", 5, "0010"),
  perm("1004", "/asambleas/convocar", "Convocar", "ACTION", "Send", 7, "0010"),
  // F3-08 (D-029): runs the day of the assembly.
  perm("1005", "/asambleas/conducir", "Conducir", "ACTION", "Gavel", 9, "0010"),
  // F3-01 (D-030): registration desk.
  perm(
    "1006",
    "/asambleas/mesa",
    "Mesa de registro",
    "ACTION",
    "ScanLine",
    11,
    "0010"
  ),
  // F4-04 (D-039): audit trail (shows who voted what).
  perm(
    "1007",
    "/asambleas/auditoria",
    "Auditoría",
    "ACTION",
    "ShieldCheck",
    13,
    "0010"
  ),
  // F4-02 (D-041): prepares and approves the minutes.
  perm("1008", "/asambleas/acta", "Acta", "ACTION", "FileText", 14, "0010"),
  perm("0801", "/reglamento/acceso", "Acceso", "ACTION", "LogIn", 1, "0008"),
  perm("0802", "/reglamento/editar", "Editar", "ACTION", "Edit", 5, "0008"),
]

const ids = (suffixes: string[]) => suffixes.map((suffix) => P + suffix)

const DASHBOARD = ids(["0002", "0201"])
// F1-14: every condominium role sees "Mis unidades" (Copropiedad menu);
// F2-11 adds "Mis asambleas".
const MY_UNITS = ids(["0006", "0009", "0901", "0011", "1101"])
const MEMBER = [...DASHBOARD, ...MY_UNITS]
const CONDO_ADMIN = [
  ...MEMBER,
  ...ids([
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
    "0010",
    "1001",
    "1002",
    "1003",
    "1004",
    "1005",
    "1006",
    "1007",
    "1008",
  ]),
]
// F1-13: read-only units for the registration desk; the moderator also
// reads the rules. Both read the assemblies (F2-01); the moderator also
// conducts the day of the assembly (F3-08, D-029).
const READER = [...MEMBER, ...ids(["0007", "0701", "0010", "1001"])]
// F3-01: the operator runs the registration desk (D-030).
const DESK_OPERATOR = [...READER, ...ids(["1006"])]
const MODERATOR = [...READER, ...ids(["0008", "0801", "1005"])]

// roleId -> permission ids. Admin gets everything; Propietario and Residente
// Dashboard and Mis unidades; the condominium admin the Copropiedad menu.
export const seedRolePermissions = (permissions: PermissionModel[]) =>
  new Map<string, Set<string>>([
    [ROLE_ADMIN_ID, new Set(permissions.map((p) => p.id))],
    [ROLE_CONDO_ADMIN_ID, new Set(CONDO_ADMIN)],
    [ROLE_OWNER_ID, new Set(MEMBER)],
    [ROLE_RESIDENT_ID, new Set(MEMBER)],
    [ROLE_DESK_OPERATOR_ID, new Set(DESK_OPERATOR)],
    [ROLE_MODERATOR_ID, new Set(MODERATOR)],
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
  ordinaryNoticeDays: 15,
  extraordinaryNoticeDays: 15,
  saturdayIsBusinessDay: true,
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
    // Demo-only members (see seedUsers).
    // Carlos administers Torre Central only (auto-selected on login).
    membership(5, CONDO_TORRE_ID, ROLE_CONDO_ADMIN_ID),
    membership(6, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(7, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(8, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(9, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(10, CONDO_ALMENDROS_ID, ROLE_RESIDENT_ID),
    membership(11, CONDO_ALMENDROS_ID, ROLE_RESIDENT_ID),
    // Natalia owns 2-304 and moderates the assemblies (F1-13).
    membership(12, CONDO_ALMENDROS_ID, ROLE_MODERATOR_ID),
    membership(13, CONDO_TORRE_ID, ROLE_OWNER_ID),
    membership(14, CONDO_TORRE_ID, ROLE_OWNER_ID),
    membership(15, CONDO_TORRE_ID, ROLE_RESIDENT_ID),
    // Isabella owns in both condominiums (switcher as an owner).
    membership(16, CONDO_ALMENDROS_ID, ROLE_OWNER_ID),
    membership(16, CONDO_TORRE_ID, ROLE_OWNER_ID),
    // Diego owns 1-502 and runs the registration desk (F1-13).
    membership(17, CONDO_ALMENDROS_ID, ROLE_DESK_OPERATOR_ID),
    // Paula rented 2-102 until January 2025: inactive member (F0-10).
    { ...membership(18, CONDO_ALMENDROS_ID, ROLE_RESIDENT_ID), active: false },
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
  const resident = (
    n: number,
    target: MockUnit,
    relation: ResidentRelation = "OWNER",
    startDate: string | null = null,
    endDate: string | null = null
  ): MockUnitResident => ({
    id: crypto.randomUUID(),
    unitId: target.id,
    userId: userId(n),
    relation,
    startDate,
    endDate,
    createdAt: ts,
    updatedAt: ts,
  })
  // F3-04: enough owned coefficient in Los Almendros to reach the quorum
  // in the demo. Seven owners get three more apartments each on floors
  // 3 to 5; Natalia and Diego keep one (they run the assembly).
  const extraOwners = [2, 3, 6, 7, 8, 9, 16]
  const free = units.filter(
    (u) =>
      u.condominiumId === CONDO_ALMENDROS_ID &&
      Number(u.number) >= 300 &&
      !(u.tower === "Torre 1" && u.number === "502") &&
      !(u.tower === "Torre 2" && u.number === "304")
  )
  const extra = extraOwners.flatMap((n, index) =>
    free.slice(index * 3, index * 3 + 3).map((target) => resident(n, target))
  )
  return [
    ...extra,
    resident(2, find(CONDO_ALMENDROS_ID, "Torre 1", "101")),
    resident(3, find(CONDO_ALMENDROS_ID, "Torre 1", "102")),
    resident(1, find(CONDO_TORRE_ID, "", "201")),
    // Demo-only residents (see seedUsers).
    resident(6, find(CONDO_ALMENDROS_ID, "Torre 1", "103")),
    resident(11, find(CONDO_ALMENDROS_ID, "Torre 1", "103"), "RESIDENT"),
    resident(7, find(CONDO_ALMENDROS_ID, "Torre 1", "104")),
    resident(8, find(CONDO_ALMENDROS_ID, "Torre 1", "201")),
    resident(17, find(CONDO_ALMENDROS_ID, "Torre 1", "502")),
    resident(9, find(CONDO_ALMENDROS_ID, "Torre 2", "101")),
    resident(
      10,
      find(CONDO_ALMENDROS_ID, "Torre 2", "102"),
      "TENANT",
      "2025-02-01"
    ),
    // F1-08: ended lease kept as the unit's history.
    resident(
      18,
      find(CONDO_ALMENDROS_ID, "Torre 2", "102"),
      "TENANT",
      "2023-02-01",
      "2025-01-31"
    ),
    resident(16, find(CONDO_ALMENDROS_ID, "Torre 2", "201")),
    resident(12, find(CONDO_ALMENDROS_ID, "Torre 2", "304")),
    resident(13, find(CONDO_TORRE_ID, "", "101")),
    resident(14, find(CONDO_TORRE_ID, "", "202")),
    resident(15, find(CONDO_TORRE_ID, "", "203"), "TENANT"),
    resident(16, find(CONDO_TORRE_ID, "", "301")),
  ]
}

// ---------------------------------------------------------------------------
// Assemblies (F2-01, F2-02). Demo only: a draft in Los Almendros a few
// months ahead, so the list is not empty.

export type MockAssembly = AssemblyModel

// F2-07: the file lives in mock-server/files.ts under storageKey.
export type MockAssemblyDocument = AssemblyDocumentModel & {
  storageKey: string
}

// D-026: file sent in parts by FileUpload (backend table Uploads).
export interface MockUpload {
  id: string
  condominiumId: string
  userId: string
  fileName: string
  size: number
  receivedBytes: number
  parts: number[]
  status: "UPLOADING" | "COMPLETED" | "USED"
  contentType: string | null
  storageKey: string | null
  createdAt: string
  updatedAt: string
}

// F2-08: units and coefficient are read from the frozen roll.
export type MockProxy = Omit<
  ProxyModel,
  "grantorUnits" | "grantorCoefficient" | "file"
> & {
  assemblyId: string
  file: { key: string; name: string; contentType: string } | null
  reviewedBy: string | null
}

export const seedAssemblies = (): MockAssembly[] => {
  const ts = now()
  const today = new Date()
  const nextYear = today.getUTCFullYear() + 1
  // 9:00 a. m. in Colombia (UTC-5) of March 20 next year.
  const scheduledAt = `${nextYear}-03-20T14:00:00.000Z`
  return [
    {
      id: DEMO_ASSEMBLY_ID,
      condominiumId: CONDO_ALMENDROS_ID,
      type: "ORDINARY",
      modality: "IN_PERSON",
      scheduledAt,
      location: "Salón comunal, torre 1",
      status: "DRAFT",
      convenedAt: null,
      startedAt: null,
      finishedAt: null,
      agendaLockedAt: null,
      createdAt: ts,
      updatedAt: ts,
    },
  ]
}

// F2-03/F2-04: agenda of the demo assembly. The usual items (F2-05) come
// first, as the "Puntos habituales" button leaves them.
export interface MockAgendaItem {
  id: string
  assemblyId: string
  position: number
  title: string
  description: string | null
  vote: AgendaVote | null
  // F3-08 (D-029): progress on the day of the assembly.
  status: AgendaItemStatus
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
  updatedAt: string
}

// F3-01 (D-030): person registered at the desk.
export type MockAttendee = Omit<AttendeeModel, "state" | "hasDevice"> & {
  assemblyId: string
  registeredBy: string
  // F3-13: sha256 of the key of the device bound to the pass.
  deviceHash: string | null
}

// F3-06/F3-14 (D-032): presence check with a rotating QR.
export type MockVerification = Omit<VerificationModel, "confirmed"> & {
  assemblyId: string
  secret: string
}

// F3-09 (D-033): the vote of an agenda item and its ballots.
export type MockVoting = Omit<
  VotingModel,
  "itemPosition" | "itemTitle" | "voters"
> & {
  assemblyId: string
  verificationId: string | null
  closedByName: string | null
}

export interface MockBallot {
  id: string
  votingId: string
  attendeeId: string
  // F5-02 (D-044): null in a secret voting (see MockSecretVote).
  choice: BallotChoice | null
  // D-034: index of the answer when choice is OPTION.
  option: number | null
  coefficient: number
  units: number
  at: string
}

// F5-02 (D-044): the answer of a secret voting, with no person or time.
export interface MockSecretVote {
  id: string
  votingId: string
  choice: BallotChoice
  option: number | null
  coefficient: number
  units: number
}

// F5-03 (D-044): a proposal raised during the session.
export type MockProposal = Omit<
  ProposalModel,
  "itemPosition" | "itemTitle" | "votingIds"
> & { assemblyId: string }

export interface MockConfirmation {
  verificationId: string
  attendeeId: string
  at: string
}

// F3-05 (D-031): each exit and return, with who recorded it.
export interface MockAttendanceMove {
  id: string
  attendeeId: string
  assemblyId: string
  kind: "LEFT" | "RETURNED"
  byUserId: string
  byName: string
  selfService: boolean
  at: string
}

// F4-02/F4-03 (D-041): review and approval of the minutes.
export interface MockMinutesSigner {
  attendeeId: string
  role: SignerRole
  position: number
  fullName: string
  userId: string | null
  approvedAt: string | null
}

export interface MockMinutesReview {
  assemblyId: string
  status: MinutesStatus
  summaries: Record<string, string>
  observations: string | null
  signers: MockMinutesSigner[]
  updatedBy: string
  updatedAt: string
  submittedAt: string | null
  approvedAt: string | null
  approvedVia: MinutesApproval | null
  pdfKey: string | null
  pdfHash: string | null
  signedKey: string | null
  signedFileName: string | null
  signedContentType: string | null
}

// F3-08: log of the day of the assembly.
export type MockAssemblyEvent = AssemblyEventModel & {
  assemblyId: string
}

const DEMO_ASSEMBLY_ID = "e0000000-0000-4000-8000-000000000001"

const DEMO_AGENDA: Pick<MockAgendaItem, "title" | "description" | "vote">[] =
  [
    ...USUAL_AGENDA_ITEMS,
    {
      title: "Informe de gestión de la administración",
      description: "Presenta la administradora. Incluye el estado de cartera.",
      vote: null,
    },
    {
      title: "Aprobación de los estados financieros",
      description: null,
      vote: {
        question: "¿Aprueba los estados financieros con corte a diciembre?",
        majority: "SIMPLE",
      },
    },
    {
      title: "Reforma del reglamento: uso de la piscina",
      description: "Nuevo horario y aforo máximo por unidad.",
      vote: {
        question: "¿Aprueba la reforma al reglamento propuesta?",
        majority: "QUALIFIED",
      },
    },
    {
      title: "Contratación de la empresa de vigilancia",
      description: "Tres cotizaciones revisadas por el consejo.",
      vote: {
        question: "¿Qué empresa de vigilancia se contrata para 2027?",
        majority: "SIMPLE",
        options: ["Seguridad Andina", "Vigías del Norte", "Guardianes 24/7"],
      },
    },
    { title: "Proposiciones y varios", description: null, vote: null },
  ]

export const seedAgendaItems = (): MockAgendaItem[] => {
  const ts = now()
  return DEMO_AGENDA.map((item, index) => ({
    ...item,
    vote: item.vote
      ? { ...item.vote, options: [...(item.vote.options ?? [])] }
      : null,
    id: `e1000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    assemblyId: DEMO_ASSEMBLY_ID,
    position: index + 1,
    status: "PENDING",
    startedAt: null,
    finishedAt: null,
    createdAt: ts,
    updatedAt: ts,
  }))
}
