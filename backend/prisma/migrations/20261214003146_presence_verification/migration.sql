-- AlterTable
ALTER TABLE "AssemblyAttendees" ADD COLUMN     "absent_since" TIMESTAMPTZ(3),
ADD COLUMN     "device_bound_at" TIMESTAMPTZ(3),
ADD COLUMN     "device_hash" VARCHAR(64);

-- CreateTable
CREATE TABLE "AssemblyVerifications" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "secret" VARCHAR(64) NOT NULL,
    "opened_by" TEXT NOT NULL,
    "opened_by_name" VARCHAR(101) NOT NULL,
    "opened_at" TIMESTAMPTZ(3) NOT NULL,
    "closes_at" TIMESTAMPTZ(3) NOT NULL,
    "closed_at" TIMESTAMPTZ(3),
    "present_coefficient" DECIMAL(9,6),
    "present_percent" DECIMAL(7,4),
    "required_percent" DECIMAL(5,2),
    "reached" BOOLEAN,
    "confirmed" INTEGER,
    "absent" INTEGER,

    CONSTRAINT "AssemblyVerifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyVerificationConfirmations" (
    "id" TEXT NOT NULL,
    "verification_id" TEXT NOT NULL,
    "attendee_id" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AssemblyVerificationConfirmations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyVerifications_assembly_id_number_key" ON "AssemblyVerifications"("assembly_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyVerificationConfirmations_verification_id_attendee__key" ON "AssemblyVerificationConfirmations"("verification_id", "attendee_id");

-- AddForeignKey
ALTER TABLE "AssemblyVerifications" ADD CONSTRAINT "AssemblyVerifications_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyVerificationConfirmations" ADD CONSTRAINT "AssemblyVerificationConfirmations_verification_id_fkey" FOREIGN KEY ("verification_id") REFERENCES "AssemblyVerifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyVerificationConfirmations" ADD CONSTRAINT "AssemblyVerificationConfirmations_attendee_id_fkey" FOREIGN KEY ("attendee_id") REFERENCES "AssemblyAttendees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
