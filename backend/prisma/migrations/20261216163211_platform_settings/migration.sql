-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "theme" VARCHAR(30) NOT NULL DEFAULT 'vivania',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- D-038: the current colors stay as the default theme.
INSERT INTO "PlatformSettings" ("id", "theme", "updated_at")
VALUES (1, 'vivania', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Administración > Apariencia: the platform administrator picks the color
-- theme of the whole platform.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012', '/apariencia', 'Apariencia', 'MENU', 'Palette', 20, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0001', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1201', '/apariencia/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1202', '/apariencia/editar', 'Editar', 'ACTION', 'Edit', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Roles" r
CROSS JOIN "Permissions" p
WHERE r."scope" = 'PLATFORM'
  AND p.id IN (
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1201',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1202'
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
