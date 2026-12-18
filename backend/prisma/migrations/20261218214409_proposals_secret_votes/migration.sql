-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('RECORDED', 'WITHDRAWN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AssemblyEventType" ADD VALUE 'PROPOSAL_ADDED';
ALTER TYPE "AssemblyEventType" ADD VALUE 'PROPOSAL_WITHDRAWN';

-- AlterTable
ALTER TABLE "AgendaItems" ADD COLUMN     "vote_secret" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "AssemblyBallots" ALTER COLUMN "choice" DROP NOT NULL;

-- AlterTable
ALTER TABLE "AssemblyVotings" ADD COLUMN     "proposal_id" TEXT,
ADD COLUMN     "secret" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AssemblySecretVotes" (
    "id" TEXT NOT NULL,
    "voting_id" TEXT NOT NULL,
    "choice" "VoteChoice" NOT NULL,
    "option" INTEGER,
    "coefficient" DECIMAL(9,6) NOT NULL,
    "units" INTEGER NOT NULL,

    CONSTRAINT "AssemblySecretVotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyProposals" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(1000),
    "proposer_name" VARCHAR(120) NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'RECORDED',
    "created_by_name" VARCHAR(101) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "withdrawn_at" TIMESTAMPTZ(3),

    CONSTRAINT "AssemblyProposals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblySecretVotes_voting_id_idx" ON "AssemblySecretVotes"("voting_id");

-- CreateIndex
CREATE INDEX "AssemblyProposals_item_id_idx" ON "AssemblyProposals"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyProposals_assembly_id_number_key" ON "AssemblyProposals"("assembly_id", "number");

-- AddForeignKey
ALTER TABLE "AssemblyVotings" ADD CONSTRAINT "AssemblyVotings_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "AssemblyProposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblySecretVotes" ADD CONSTRAINT "AssemblySecretVotes_voting_id_fkey" FOREIGN KEY ("voting_id") REFERENCES "AssemblyVotings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyProposals" ADD CONSTRAINT "AssemblyProposals_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
