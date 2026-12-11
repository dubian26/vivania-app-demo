-- CreateEnum
CREATE TYPE "ProxyStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "ProxyOrigin" AS ENUM ('OWNER', 'ADMIN');

-- CreateTable
CREATE TABLE "AssemblyDocuments" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "file_name" VARCHAR(120) NOT NULL,
    "content_type" VARCHAR(50) NOT NULL,
    "size" INTEGER NOT NULL,
    "storage_key" VARCHAR(200) NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssemblyDocuments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssemblyProxies" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "grantor_user_id" TEXT NOT NULL,
    "grantor_name" VARCHAR(101) NOT NULL,
    "holder_user_id" TEXT,
    "holder_name" VARCHAR(101) NOT NULL,
    "holder_document" VARCHAR(15) NOT NULL,
    "holder_email" VARCHAR(100) NOT NULL,
    "status" "ProxyStatus" NOT NULL DEFAULT 'PENDING',
    "origin" "ProxyOrigin" NOT NULL,
    "document_key" VARCHAR(200),
    "document_name" VARCHAR(120),
    "document_content_type" VARCHAR(50),
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMPTZ(3),
    "reject_reason" VARCHAR(300),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssemblyProxies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssemblyDocuments_assembly_id_idx" ON "AssemblyDocuments"("assembly_id");

-- CreateIndex
CREATE INDEX "AssemblyProxies_assembly_id_idx" ON "AssemblyProxies"("assembly_id");

-- CreateIndex
CREATE INDEX "AssemblyProxies_assembly_id_grantor_user_id_idx" ON "AssemblyProxies"("assembly_id", "grantor_user_id");

-- AddForeignKey
ALTER TABLE "AssemblyDocuments" ADD CONSTRAINT "AssemblyDocuments_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssemblyProxies" ADD CONSTRAINT "AssemblyProxies_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
