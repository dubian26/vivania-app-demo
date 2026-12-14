-- CreateEnum
CREATE TYPE "AttendanceMoveKind" AS ENUM ('LEFT', 'RETURNED');

-- AlterTable
ALTER TABLE "AssemblyAttendees" ADD COLUMN     "left_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "AssemblyAttendanceMoves" (
    "id" TEXT NOT NULL,
    "attendee_id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "kind" "AttendanceMoveKind" NOT NULL,
    "by_user_id" TEXT NOT NULL,
    "by_name" VARCHAR(101) NOT NULL,
    "self_service" BOOLEAN NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AssemblyAttendanceMoves_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblyAttendanceMoves_assembly_id_at_idx" ON "AssemblyAttendanceMoves"("assembly_id", "at");

-- AddForeignKey
ALTER TABLE "AssemblyAttendanceMoves" ADD CONSTRAINT "AssemblyAttendanceMoves_attendee_id_fkey" FOREIGN KEY ("attendee_id") REFERENCES "AssemblyAttendees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
