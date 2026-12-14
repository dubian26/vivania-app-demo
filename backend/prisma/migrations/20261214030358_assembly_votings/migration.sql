-- CreateEnum
CREATE TYPE "VoteChoice" AS ENUM ('YES', 'NO', 'ABSTAIN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AssemblyEventType" ADD VALUE 'VOTING_OPENED';
ALTER TYPE "AssemblyEventType" ADD VALUE 'VOTING_CLOSED';

-- CreateTable
CREATE TABLE "AssemblyVotings" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "planned" BOOLEAN NOT NULL DEFAULT true,
    "verification_id" TEXT,
    "question" VARCHAR(300) NOT NULL,
    "majority" "MajorityType" NOT NULL,
    "basis" "VotingBasis" NOT NULL,
    "opened_by" TEXT NOT NULL,
    "opened_by_name" VARCHAR(101) NOT NULL,
    "opened_at" TIMESTAMPTZ(3) NOT NULL,
    "closed_at" TIMESTAMPTZ(3),
    "closed_by_name" VARCHAR(101),
    "yes" DECIMAL(12,6),
    "no" DECIMAL(12,6),
    "abstain" DECIMAL(12,6),
    "base" DECIMAL(12,6),
    "required" DECIMAL(12,6),
    "required_percent" DECIMAL(5,2),
    "voters" INTEGER,
    "approved" BOOLEAN,

    CONSTRAINT "AssemblyVotings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyBallots" (
    "id" TEXT NOT NULL,
    "voting_id" TEXT NOT NULL,
    "attendee_id" TEXT NOT NULL,
    "choice" "VoteChoice" NOT NULL,
    "coefficient" DECIMAL(9,6) NOT NULL,
    "units" INTEGER NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AssemblyBallots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblyVotings_item_id_idx" ON "AssemblyVotings"("item_id");

-- CreateIndex
CREATE INDEX "AssemblyVotings_assembly_id_idx" ON "AssemblyVotings"("assembly_id");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyBallots_voting_id_attendee_id_key" ON "AssemblyBallots"("voting_id", "attendee_id");

-- AddForeignKey
ALTER TABLE "AssemblyVotings" ADD CONSTRAINT "AssemblyVotings_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyBallots" ADD CONSTRAINT "AssemblyBallots_voting_id_fkey" FOREIGN KEY ("voting_id") REFERENCES "AssemblyVotings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyBallots" ADD CONSTRAINT "AssemblyBallots_attendee_id_fkey" FOREIGN KEY ("attendee_id") REFERENCES "AssemblyAttendees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
