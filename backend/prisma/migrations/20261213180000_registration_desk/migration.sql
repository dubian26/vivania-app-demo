-- CreateEnum
CREATE TYPE "CheckInMethod" AS ENUM ('QR', 'MANUAL');

-- CreateTable
CREATE TABLE "AssemblyAttendees" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "subject" VARCHAR(60) NOT NULL,
    "user_id" TEXT,
    "document" VARCHAR(15),
    "full_name" VARCHAR(101) NOT NULL,
    "method" "CheckInMethod" NOT NULL,
    "registered_by" TEXT NOT NULL,
    "registered_name" VARCHAR(101) NOT NULL,
    "registered_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AssemblyAttendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyAttendeeUnits" (
    "id" TEXT NOT NULL,
    "attendee_id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "roll_unit_id" TEXT NOT NULL,
    "tower" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "coefficient" DECIMAL(9,6) NOT NULL,
    "proxy_id" TEXT,
    "grantor_name" VARCHAR(101),

    CONSTRAINT "AssemblyAttendeeUnits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyAttendees_assembly_id_subject_key" ON "AssemblyAttendees"("assembly_id", "subject");

-- CreateIndex
CREATE INDEX "AssemblyAttendeeUnits_attendee_id_idx" ON "AssemblyAttendeeUnits"("attendee_id");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyAttendeeUnits_assembly_id_roll_unit_id_key" ON "AssemblyAttendeeUnits"("assembly_id", "roll_unit_id");

-- AddForeignKey
ALTER TABLE "AssemblyAttendees" ADD CONSTRAINT "AssemblyAttendees_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyAttendeeUnits" ADD CONSTRAINT "AssemblyAttendeeUnits_attendee_id_fkey" FOREIGN KEY ("attendee_id") REFERENCES "AssemblyAttendees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- F3-01 (D-030): "Mesa" registers the attendance. For the platform roles,
-- the condominium administrator and the desk operator.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1006', '/asambleas/mesa', 'Mesa de registro', 'ACTION', 'ScanLine', 11, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1006', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Roles" r
WHERE r."scope" = 'PLATFORM'
   OR r.id IN ('a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000006')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
