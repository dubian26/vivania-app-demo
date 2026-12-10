-- CreateEnum
CREATE TYPE "NoticeStatus" AS ENUM ('SENT', 'FAILED');

-- AlterTable
ALTER TABLE "Condominiums" ADD COLUMN     "extraordinary_notice_days" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "ordinary_notice_days" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE "AssemblyRollUnits" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "type" "UnitType" NOT NULL,
    "tower" VARCHAR(30) NOT NULL,
    "number" VARCHAR(20) NOT NULL,
    "coefficient" DECIMAL(9,6) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssemblyRollUnits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyRollOwners" (
    "id" TEXT NOT NULL,
    "roll_unit_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "full_name" VARCHAR(101) NOT NULL,
    "email" VARCHAR(100) NOT NULL,

    CONSTRAINT "AssemblyRollOwners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyNotices" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "full_name" VARCHAR(101) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "status" "NoticeStatus" NOT NULL,
    "message_id" VARCHAR(200),
    "error" VARCHAR(300),
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "sent_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssemblyNotices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyRollUnits_assembly_id_unit_id_key" ON "AssemblyRollUnits"("assembly_id", "unit_id");

-- CreateIndex
CREATE INDEX "AssemblyRollOwners_roll_unit_id_idx" ON "AssemblyRollOwners"("roll_unit_id");

-- CreateIndex
CREATE INDEX "AssemblyRollOwners_user_id_idx" ON "AssemblyRollOwners"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyNotices_assembly_id_user_id_key" ON "AssemblyNotices"("assembly_id", "user_id");

-- AddForeignKey
ALTER TABLE "AssemblyRollUnits" ADD CONSTRAINT "AssemblyRollUnits_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyRollOwners" ADD CONSTRAINT "AssemblyRollOwners_roll_unit_id_fkey" FOREIGN KEY ("roll_unit_id") REFERENCES "AssemblyRollUnits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyNotices" ADD CONSTRAINT "AssemblyNotices_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
