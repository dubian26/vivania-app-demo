-- CreateEnum
CREATE TYPE "MajorityType" AS ENUM ('SIMPLE', 'QUALIFIED');

-- CreateTable
CREATE TABLE "AgendaItems" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(1000),
    "question" VARCHAR(300),
    "majority" "MajorityType",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgendaItems_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgendaItems_assembly_id_position_idx" ON "AgendaItems"("assembly_id", "position");

-- AddForeignKey
ALTER TABLE "AgendaItems" ADD CONSTRAINT "AgendaItems_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
