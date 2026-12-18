-- AlterTable
ALTER TABLE "Assemblies" ADD COLUMN     "second_call_of" TEXT;

-- AlterTable
ALTER TABLE "Condominiums" ADD COLUMN     "saturday_is_business_day" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE UNIQUE INDEX "Assemblies_second_call_of_key" ON "Assemblies"("second_call_of");

-- AddForeignKey
ALTER TABLE "Assemblies" ADD CONSTRAINT "Assemblies_second_call_of_fkey" FOREIGN KEY ("second_call_of") REFERENCES "Assemblies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

