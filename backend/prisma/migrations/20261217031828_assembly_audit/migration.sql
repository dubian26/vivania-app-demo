-- CreateTable
CREATE TABLE "AssemblyAudit" (
    "id" TEXT NOT NULL,
    "assembly_id" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "actor_id" TEXT,
    "actor_name" VARCHAR(101) NOT NULL,
    "attendee_id" TEXT,
    "attendee_name" VARCHAR(101),
    "device_hash" VARCHAR(64),
    "user_agent" VARCHAR(300),
    "detail" JSONB NOT NULL,
    "prev_hash" VARCHAR(64) NOT NULL,
    "hash" VARCHAR(64) NOT NULL,

    CONSTRAINT "AssemblyAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssemblyAudit_assembly_id_seq_key" ON "AssemblyAudit"("assembly_id", "seq");

-- AddForeignKey
ALTER TABLE "AssemblyAudit" ADD CONSTRAINT "AssemblyAudit_assembly_id_fkey" FOREIGN KEY ("assembly_id") REFERENCES "Assemblies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- F4-04 (D-039): the audit trail only grows. UPDATE is refused; DELETE
-- only goes through when its assembly is already gone (cascade), which
-- the app never does (D-022). TRUNCATE is refused too.
CREATE FUNCTION assembly_audit_append_only() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (
    SELECT 1 FROM "Assemblies" WHERE "id" = OLD."assembly_id"
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'AssemblyAudit is append-only';
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AssemblyAudit_append_only"
BEFORE UPDATE OR DELETE ON "AssemblyAudit"
FOR EACH ROW EXECUTE FUNCTION assembly_audit_append_only();

CREATE FUNCTION assembly_audit_no_truncate() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AssemblyAudit is append-only';
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AssemblyAudit_no_truncate"
BEFORE TRUNCATE ON "AssemblyAudit"
FOR EACH STATEMENT EXECUTE FUNCTION assembly_audit_no_truncate();

-- F4-04: the audit trail is read by the platform roles and the
-- condominium administrator (it shows who voted what).
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1007', '/asambleas/auditoria', 'Auditoría', 'ACTION', 'ShieldCheck', 13, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0010', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1007', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Roles" r
WHERE r."scope" = 'PLATFORM'
   OR r.id = 'a0000000-0000-4000-8000-000000000003'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
