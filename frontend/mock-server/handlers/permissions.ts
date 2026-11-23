import type { PermissionModel } from "@/models/permission-model"
import { requireUser, type MockContext } from "../http"
import { db } from "../store"

// GET /permissions/role/:roleId (private). Needed by the protected layout
// to build the sidebar menu right after login.
export async function listByRole(ctx: MockContext): Promise<PermissionModel[]> {
  await requireUser(ctx)
  const assigned = db().rolePermissions.get(ctx.params.roleId) ?? new Set<string>()
  return db().permissions.filter((p) => assigned.has(p.id))
}
