-- Users.roleId becomes optional: the platform role is only for platform
-- staff. Residents and owners get their access from Memberships.
ALTER TABLE "Users" ALTER COLUMN "roleId" DROP NOT NULL;

-- The "Cliente" role only existed to fill that column: remove it.
UPDATE "Users" SET "roleId" = NULL
WHERE "roleId" IN (SELECT id FROM "Roles" WHERE "name" = 'Cliente');

DELETE FROM "RolePermissions"
WHERE "roleId" IN (SELECT id FROM "Roles" WHERE "name" = 'Cliente');

DELETE FROM "Roles" WHERE "name" = 'Cliente';
