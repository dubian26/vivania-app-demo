-- F1-08: ending a person-unit link keeps the row as history (end_date), so
-- the same person may be linked to the unit again later. Only one current
-- link per person and unit is enforced by the application.
DROP INDEX "UnitResidents_unitId_userId_key";

CREATE INDEX "UnitResidents_unitId_idx" ON "UnitResidents"("unitId");
