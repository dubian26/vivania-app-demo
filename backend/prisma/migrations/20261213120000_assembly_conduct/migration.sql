-- CreateEnum
CREATE TYPE "AgendaItemStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'FINISHED');

-- CreateEnum
CREATE TYPE "AssemblyEventType" AS ENUM ('REGISTRATION_OPENED', 'STARTED', 'SUSPENDED', 'RESUMED', 'FINISHED', 'ITEM_STARTED', 'ITEM_FINISHED');

-- AlterTable
ALTER TABLE "AgendaItems" ADD COLUMN     "finished_at" TIMESTAMPTZ(3),
ADD COLUMN     "started_at" TIMESTAMPTZ(3),
ADD COLUMN     "status" "AgendaItemStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "Assemblies" ADD COLUMN     "agenda_locked_at" TIMESTAMPTZ(3),
ADD COLUMN     "finished_at" TIMESTAMPTZ(3),
ADD COLUMN     "started_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "AssemblyEvents" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "type" "AssemblyEventType" NOT NULL,
    "item_id" TEXT,
    "item_title" VARCHAR(200),
    "user_id" TEXT NOT NULL,
    "user_name" VARCHAR(101) NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "seq" SERIAL NOT NULL,

    CONSTRAINT "AssemblyEvents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblyEvents_assembly_id_at_idx" ON "AssemblyEvents"("assembly_id", "at");

-- AddForeignKey
ALTER TABLE "AssemblyEvents" ADD CONSTRAINT "AssemblyEvents_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- F3-08 (D-029): "Conducir" opens the registration, starts, suspends,
-- resumes and finishes the assembly and moves through its agenda. For the
-- platform roles, the condominium administrator and the moderator.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1005', '/asambleas/conducir', 'Conducir', 'ACTION', 'Gavel', 9, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1005', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Roles" r
WHERE r."scope" = 'PLATFORM'
   OR r.id IN ('a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000007')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
