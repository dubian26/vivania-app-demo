import type { RoleModel } from "@/models/role-model"
import { requireUser, type MockContext } from "../http"
import { db } from "../store"

// GET /roles?scope=PLATFORM|CONDOMINIUM (private). Only the listing is
// emulated: it feeds the role selectors of the members dialog.
export async function list(ctx: MockContext): Promise<RoleModel[]> {
  await requireUser(ctx)
  const scope = ctx.query.get("scope")
  return db()
    .roles.filter((role) => !scope || role.scope === scope)
    .sort((a, b) => a.name.localeCompare(b.name, "es"))
}
