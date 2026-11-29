-- Demo data (mirrors frontend/mock-server/seed.ts). Coefficients are
-- proportional to the private area and add up to exactly 100%.
INSERT INTO "Condominiums" ("id", "name", "tax_id", "address", "city", "phone", "email", "active", "created_at", "updated_at")
VALUES
('d0000000-0000-4000-8000-000000000001', 'Conjunto Residencial Los Almendros', '900123456-1', 'Calle 45 # 12-30', 'Bogotá', '6015551234', 'admin@losalmendros.co', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('d0000000-0000-4000-8000-000000000002', 'Edificio Torre Central', '900654321-7', 'Carrera 7 # 72-15', 'Medellín', '6045559876', 'administracion@torrecentral.co', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- Los Almendros: 2 towers x 5 floors x 4 apartments. Corner apartments
-- (x01, x04) have 72.5 m2, the rest 60 m2 (2650 m2 in total).
INSERT INTO "Units" ("id", "condominiumId", "type", "tower", "number", "area", "coefficient", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'd0000000-0000-4000-8000-000000000001', 'APARTMENT',
       'Torre ' || t, (f * 100 + a)::text,
       CASE WHEN a IN (1, 4) THEN 72.5 ELSE 60 END,
       CASE WHEN a IN (1, 4) THEN 2.735849 ELSE 2.264151 END,
       true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM generate_series(1, 2) t, generate_series(1, 5) f, generate_series(1, 4) a
ON CONFLICT ("condominiumId", "tower", "number") DO NOTHING;

-- Torre Central: 4 commercial units (80 m2) + 12 offices (45 m2), 860 m2.
INSERT INTO "Units" ("id", "condominiumId", "type", "tower", "number", "area", "coefficient", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'd0000000-0000-4000-8000-000000000002', 'COMMERCIAL', '',
       (100 + n)::text, 80, 9.302326, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM generate_series(1, 4) n
ON CONFLICT ("condominiumId", "tower", "number") DO NOTHING;

INSERT INTO "Units" ("id", "condominiumId", "type", "tower", "number", "area", "coefficient", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'd0000000-0000-4000-8000-000000000002', 'OFFICE', '',
       (f * 100 + o)::text, 45, 5.232558, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM generate_series(2, 3) f, generate_series(1, 6) o
ON CONFLICT ("condominiumId", "tower", "number") DO NOTHING;

-- Memberships: José administers Los Almendros and owns an office in Torre
-- Central (shows the condominium switcher); Adriana and Manuel are owners.
INSERT INTO "Memberships" ("id", "userId", "condominiumId", "roleId", "active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, u.id, m.condominium_id, m.role_id, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  ('jose.salazar1@hotmail.com', 'd0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003'),
  ('jose.salazar1@hotmail.com', 'd0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004'),
  ('adriana.romero2@outlook.com', 'd0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004'),
  ('manuel.espinoza3@hotmail.com', 'd0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004')
) AS m(email, condominium_id, role_id)
JOIN "Users" u ON u."email" = m.email
ON CONFLICT ("userId", "condominiumId") DO NOTHING;

INSERT INTO "UnitResidents" ("id", "unitId", "userId", "relation", "created_at", "updated_at")
SELECT gen_random_uuid()::text, un.id, u.id, r.relation::"ResidentRelation", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  ('adriana.romero2@outlook.com', 'd0000000-0000-4000-8000-000000000001', 'Torre 1', '101', 'OWNER'),
  ('manuel.espinoza3@hotmail.com', 'd0000000-0000-4000-8000-000000000001', 'Torre 1', '102', 'OWNER'),
  ('jose.salazar1@hotmail.com', 'd0000000-0000-4000-8000-000000000002', '', '201', 'OWNER')
) AS r(email, condominium_id, tower, number, relation)
JOIN "Users" u ON u."email" = r.email
JOIN "Units" un ON un."condominiumId" = r.condominium_id AND un."tower" = r.tower AND un."number" = r.number
ON CONFLICT ("unitId", "userId") DO NOTHING;
