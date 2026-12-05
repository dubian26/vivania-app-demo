-- F1-13: condominium roles for assemblies (Phases 2/3). Fixed ids so the
-- frontend mock and tests can reference them. They are granted per
-- condominium through Memberships, like the other condominium roles.
INSERT INTO "Roles" ("id", "name", "description", "scope", "created_at", "updated_at")
VALUES
('a0000000-0000-4000-8000-000000000006', 'Operador de mesa', 'Registra la asistencia en la mesa de la asamblea (QR personal)', 'CONDOMINIUM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000007', 'Moderador', 'Conduce la asamblea: orden del día, votaciones y quórum', 'CONDOMINIUM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO UPDATE SET "scope" = 'CONDOMINIUM';

-- F1-14: "Mis unidades" under the Copropiedad menu.
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0009', '/mis-unidades', 'Mis unidades', 'MENU', 'House', 0, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0901', '/mis-unidades/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0009', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Every condominium role and the platform administrator see "Mis unidades"
-- (the page lists the units linked to the person, whatever the role).
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN "Roles" r
WHERE (r."scope" = 'CONDOMINIUM' OR r."name" = 'Administrador')
  AND p.id IN (
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0009',
    'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0901'
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Operador de mesa and Moderador: dashboard plus read-only access to units
-- (look up a unit and its people at the registration desk). The Moderador
-- also reads the rules (quorum and majorities). Assembly permissions arrive
-- with Phases 2/3.
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN (VALUES ('a0000000-0000-4000-8000-000000000006'), ('a0000000-0000-4000-8000-000000000007')) AS r(id)
WHERE p.id IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0002', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0201',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0701'
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'a0000000-0000-4000-8000-000000000007', p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
WHERE p.id IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0801'
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
