-- Roles that live inside a condominium (assigned through "Memberships").
-- Fixed ids so the frontend mock and tests can reference them.
INSERT INTO "Roles" ("id", "name", "description", "scope", "created_at", "updated_at")
VALUES
('a0000000-0000-4000-8000-000000000003', 'Administrador de copropiedad', 'Administra unidades, residentes y reglamento de la copropiedad', 'CONDOMINIUM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000004', 'Propietario', 'Propietario de una o varias unidades privadas', 'CONDOMINIUM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000005', 'Residente', 'Arrendatario o residente de una unidad privada', 'CONDOMINIUM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO UPDATE SET "scope" = 'CONDOMINIUM';

-- Permission tree:
--   Administración > Copropiedades (platform admin)
--   Copropiedad > Unidades, Reglamento (scoped to the active condominium)
INSERT INTO "Permissions" ("id", "path", "title", "type", "icon", "order", "active", "parentId", "created_at", "updated_at")
VALUES
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', '/copropiedad', 'Copropiedad', 'MENU', 'Building2', 7, true, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', '/copropiedades', 'Copropiedades', 'MENU', 'Building', 0, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0001', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', '/unidades', 'Unidades', 'MENU', 'DoorOpen', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008', '/reglamento', 'Reglamento', 'MENU', 'ScrollText', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0601', '/copropiedades/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0602', '/copropiedades/nuevo', 'Nuevo', 'ACTION', 'Plus', 3, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0603', '/copropiedades/editar', 'Editar', 'ACTION', 'Edit', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0604', '/copropiedades/inactivar', 'Inactivar', 'ACTION', 'Trash2', 10, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0605', '/copropiedades/miembros', 'Gestionar Miembros', 'ACTION', 'UsersRound', 15, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0701', '/unidades/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0702', '/unidades/nuevo', 'Nuevo', 'ACTION', 'Plus', 3, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0703', '/unidades/editar', 'Editar', 'ACTION', 'Edit', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0704', '/unidades/inactivar', 'Inactivar', 'ACTION', 'Trash2', 10, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0705', '/unidades/importar', 'Importar', 'ACTION', 'Upload', 12, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0706', '/unidades/residentes', 'Gestionar Residentes', 'ACTION', 'UsersRound', 15, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0801', '/reglamento/acceso', 'Acceso', 'ACTION', 'LogIn', 1, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0802', '/reglamento/editar', 'Editar', 'ACTION', 'Edit', 5, true, 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Platform administrator: every new permission.
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
JOIN "Roles" r ON r."name" = 'Administrador'
WHERE p.id IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0005', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0601', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0602',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0603', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0604',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0605',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0701', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0702',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0703', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0704',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0705', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0706',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0801', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0802'
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Condominium administrator: dashboard plus the Copropiedad menu.
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'a0000000-0000-4000-8000-000000000003', p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
WHERE p.id IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0002', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0201',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0006', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0007',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0008',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0701', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0702',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0703', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0704',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0705', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0706',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0801', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0802'
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Owners and residents: dashboard only for now (assemblies come in later phases).
INSERT INTO "RolePermissions" ("id", "roleId", "permissionId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r.id, p.id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Permissions" p
CROSS JOIN (VALUES ('a0000000-0000-4000-8000-000000000004'), ('a0000000-0000-4000-8000-000000000005')) AS r(id)
WHERE p.id IN ('b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0002', 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0201')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
