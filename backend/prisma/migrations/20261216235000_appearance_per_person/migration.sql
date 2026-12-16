-- D-038 (revised): every person picks the color theme from their own user
-- menu, so the Administración > Apariencia menu and its permissions go
-- away. PlatformSettings.theme stays as the default for new devices.
DELETE FROM "RolePermissions"
WHERE "permissionId" IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1201',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1202'
);

DELETE FROM "Permissions"
WHERE "id" IN (
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1201',
  'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a1202'
);

DELETE FROM "Permissions"
WHERE "id" = 'b1c1dbd9-a0eb-4e8f-8d6a-9f4b7c1a0012';
