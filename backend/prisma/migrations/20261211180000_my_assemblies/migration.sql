-- F2-11: "Mis asambleas" under the Copropiedad menu, next to "Mis unidades".
-- The page lists the assemblies where the person owns a unit of the roll
-- or holds a proxy, whatever their role, so every condominium role and the
-- platform administrator get it.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0011', '/mis-asambleas', 'Mis asambleas', 'MENU', 'QrCode', 0, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1101', '/mis-asambleas/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0011', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN "Roles" r
WHERE (r."scope" = 'CONDOMINIUM' OR r."name" = 'Webadmin')
  AND p.id IN (
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0011',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1101'
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
