-- CreateEnum
CREATE TYPE "MinutesStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED');

-- CreateEnum
CREATE TYPE "MinutesApproval" AS ENUM ('ONLINE', 'SIGNED');

-- CreateEnum
CREATE TYPE "MinutesSignerRole" AS ENUM ('PRESIDENT', 'SECRETARY', 'COMMISSION');

-- CreateTable
CREATE TABLE "AssemblyMinutes" (
    "assembly_id" TEXT NOT NULL,
    "status" "MinutesStatus" NOT NULL DEFAULT 'DRAFT',
    "summaries" JSONB NOT NULL DEFAULT '{}',
    "observations" VARCHAR(3000),
    "updated_by" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "submitted_at" TIMESTAMPTZ(3),
    "approved_at" TIMESTAMPTZ(3),
    "approved_via" "MinutesApproval",
    "pdf_key" TEXT,
    "pdf_hash" VARCHAR(64),
    "signed_key" TEXT,
    "signed_file_name" VARCHAR(255),
    "signed_content_type" VARCHAR(100),

    CONSTRAINT "AssemblyMinutes_pkey" PRIMARY KEY ("assembly_id")
);

-- CreateTable
CREATE TABLE "AssemblyMinutesSigners" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "attendee_id" TEXT NOT NULL,
    "role" "MinutesSignerRole" NOT NULL,
    "position" INTEGER NOT NULL,
    "full_name" VARCHAR(101) NOT NULL,
    "user_id" TEXT,
    "approved_at" TIMESTAMPTZ(3),

    CONSTRAINT "AssemblyMinutesSigners_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblyMinutesSigners_user_id_idx" ON "AssemblyMinutesSigners"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyMinutesSigners_assembly_id_attendee_id_key" ON "AssemblyMinutesSigners"("assembly_id", "attendee_id");

-- AddForeignKey
ALTER TABLE "AssemblyMinutes" ADD CONSTRAINT "AssemblyMinutes_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyMinutesSigners" ADD CONSTRAINT "AssemblyMinutesSigners_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "AssemblyMinutes"("assembly_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- F4-02: the condominium administrator prepares and approves the minutes.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1008', '/asambleas/acta', 'Acta', 'ACTION', 'FileText', 14, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1008', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Roles" r
WHERE r."scope" = 'PLATFORM'
   OR r.id = 'a0000000-0000-4000-8000-000000000003'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
