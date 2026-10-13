-- Complete existing role assignments with their MENU and ACTION ancestors.
-- UNION deduplicates shared ancestors and terminates for cyclic relationships.
WITH RECURSIVE assigned ("roleId", "permissionId") AS (
    SELECT "roleId", "permissionId"
    FROM "RolePermissions"
    WHERE "active" = true
    UNION
    SELECT assigned."roleId", p."parentId"
    FROM assigned
    JOIN "Permissions" p ON p."id" = assigned."permissionId"
    WHERE p."parentId" IS NOT NULL
)
INSERT INTO "RolePermissions" (
    "id", "roleId", "permissionId", "active", "created_at", "updated_at"
)
SELECT gen_random_uuid()::text, "roleId", "permissionId", true,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM assigned
ON CONFLICT ("roleId", "permissionId") DO UPDATE
SET "active" = true, "updated_at" = CURRENT_TIMESTAMP;
