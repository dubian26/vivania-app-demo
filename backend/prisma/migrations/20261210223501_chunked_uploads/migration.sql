-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('UPLOADING', 'COMPLETED', 'USED');

-- CreateTable
CREATE TABLE "Uploads" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "size" INTEGER NOT NULL,
    "received_bytes" INTEGER NOT NULL DEFAULT 0,
    "parts" INTEGER[],
    "status" "UploadStatus" NOT NULL DEFAULT 'UPLOADING',
    "content_type" VARCHAR(50),
    "storage_key" VARCHAR(200),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Uploads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Uploads_user_id_condominium_id_status_idx" ON "Uploads"("user_id", "condominium_id", "status");

-- AddForeignKey
ALTER TABLE "Uploads" ADD CONSTRAINT "Uploads_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "Condominiums"("id") ON DELETE CASCADE ON UPDATE CASCADE;
