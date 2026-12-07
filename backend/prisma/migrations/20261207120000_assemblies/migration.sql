-- CreateEnum
CREATE TYPE "AssemblyType" AS ENUM ('ORDINARY', 'EXTRAORDINARY');

-- CreateEnum
CREATE TYPE "AssemblyModality" AS ENUM ('IN_PERSON');

-- CreateEnum
CREATE TYPE "AssemblyStatus" AS ENUM ('DRAFT', 'CONVENED', 'REGISTRATION', 'IN_PROGRESS', 'SUSPENDED', 'FINISHED');

-- CreateTable
CREATE TABLE "Assemblies" (
    "id" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "type" "AssemblyType" NOT NULL,
    "modality" "AssemblyModality" NOT NULL DEFAULT 'IN_PERSON',
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "location" VARCHAR(150) NOT NULL,
    "status" "AssemblyStatus" NOT NULL DEFAULT 'DRAFT',
    "convened_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Assemblies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assemblies_condominiumId_scheduled_at_idx" ON "Assemblies"("condominiumId", "scheduled_at");

-- AddForeignKey
ALTER TABLE "Assemblies" ADD CONSTRAINT "Assemblies_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominiums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- F2-01/F2-02: "Asambleas" under the Copropiedad menu.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', '/asambleas', 'Asambleas', 'MENU', 'CalendarCheck', 3, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1001', '/asambleas/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1002', '/asambleas/nuevo', 'Nuevo', 'ACTION', 'Plus', 3, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1003', '/asambleas/editar', 'Editar', 'ACTION', 'Edit', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1004', '/asambleas/convocar', 'Convocar', 'ACTION', 'Send', 7, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Platform administrator and condominium administrator: every action.
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN "Roles" r
WHERE (r."name" = 'Administrador' OR r.id = 'a0000000-0000-4000-8000-000000000003')
  AND p.id IN (
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1001',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1002', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1003',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1004'
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Operador de mesa and Moderador: read the assemblies they will run
-- (Phase 3 adds the actions of the day of the assembly).
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN (VALUES ('a0000000-0000-4000-8000-000000000006'), ('a0000000-0000-4000-8000-000000000007')) AS r(id)
WHERE p.id IN ('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1001')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
