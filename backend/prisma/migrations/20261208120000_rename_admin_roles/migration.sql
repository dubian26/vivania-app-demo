-- D-023: shorter names for the two administrator roles. The platform role
-- becomes "Webadmin" first (role names are unique), then the condominium
-- administrator (fixed id) becomes "Administrador", the name Ley 675 uses.
UPDATE "Roles"
SET "name" = 'Webadmin', "updated_at" = CURRENT_TIMESTAMP
WHERE "name" = 'Administrador' AND "scope" = 'PLATFORM';

UPDATE "Roles"
SET "name" = 'Administrador', "updated_at" = CURRENT_TIMESTAMP
WHERE "id" = 'a0000000-0000-4000-8000-000000000003';
