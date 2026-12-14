-- AlterEnum
ALTER TYPE "VoteChoice" ADD VALUE 'OPTION';

-- AlterTable
ALTER TABLE "AgendaItems" ADD COLUMN     "options" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "AssemblyBallots" ADD COLUMN     "option" INTEGER;

-- AlterTable
ALTER TABLE "AssemblyVotings" ADD COLUMN     "option_weights" DECIMAL(12,6)[] DEFAULT ARRAY[]::DECIMAL(12,6)[],
ADD COLUMN     "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "winner" INTEGER;
