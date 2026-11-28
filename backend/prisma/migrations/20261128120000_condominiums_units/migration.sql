-- CreateEnum
CREATE TYPE "RoleScope" AS ENUM ('PLATFORM', 'CONDOMINIUM');

-- CreateEnum
CREATE TYPE "UnitType" AS ENUM ('APARTMENT', 'HOUSE', 'COMMERCIAL', 'OFFICE', 'PARKING', 'STORAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "ResidentRelation" AS ENUM ('OWNER', 'TENANT', 'RESIDENT');

-- CreateEnum
CREATE TYPE "VotingBasis" AS ENUM ('COEFFICIENT', 'UNIT');

-- AlterTable
ALTER TABLE "Roles" ADD COLUMN     "scope" "RoleScope" NOT NULL DEFAULT 'PLATFORM';

-- CreateTable
CREATE TABLE "Condominiums" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "tax_id" VARCHAR(20) NOT NULL,
    "address" VARCHAR(150) NOT NULL,
    "city" VARCHAR(60) NOT NULL,
    "phone" VARCHAR(20),
    "email" VARCHAR(100),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "quorum_percent" DECIMAL(5,2) NOT NULL DEFAULT 50,
    "qualified_majority_percent" DECIMAL(5,2) NOT NULL DEFAULT 70,
    "max_proxies_per_person" INTEGER,
    "voting_basis" "VotingBasis" NOT NULL DEFAULT 'COEFFICIENT',
    "delinquent_can_vote" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Condominiums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Units" (
    "id" TEXT NOT NULL,
    "condominiumId" TEXT NOT NULL,
    "type" "UnitType" NOT NULL,
    "tower" VARCHAR(30) NOT NULL DEFAULT '',
    "number" VARCHAR(20) NOT NULL,
    "area" DECIMAL(10,2),
    "coefficient" DECIMAL(9,6) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitResidents" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "relation" "ResidentRelation" NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitResidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Condominiums_tax_id_key" ON "Condominiums"("tax_id");

-- CreateIndex
CREATE INDEX "Memberships_condominiumId_idx" ON "Memberships"("condominiumId");

-- CreateIndex
CREATE UNIQUE INDEX "Memberships_userId_condominiumId_key" ON "Memberships"("userId", "condominiumId");

-- CreateIndex
CREATE INDEX "Units_condominiumId_idx" ON "Units"("condominiumId");

-- CreateIndex
CREATE UNIQUE INDEX "Units_condominiumId_tower_number_key" ON "Units"("condominiumId", "tower", "number");

-- CreateIndex
CREATE INDEX "UnitResidents_userId_idx" ON "UnitResidents"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UnitResidents_unitId_userId_key" ON "UnitResidents"("unitId", "userId");

-- AddForeignKey
ALTER TABLE "Memberships" ADD CONSTRAINT "Memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Memberships" ADD CONSTRAINT "Memberships_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominiums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Memberships" ADD CONSTRAINT "Memberships_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Units" ADD CONSTRAINT "Units_condominiumId_fkey" FOREIGN KEY ("condominiumId") REFERENCES "Condominiums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitResidents" ADD CONSTRAINT "UnitResidents_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnitResidents" ADD CONSTRAINT "UnitResidents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

