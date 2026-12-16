import { ThemePicker } from "@/components/appearance/theme-picker"
import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { hasPermission } from "@/lib/auth"
import { errorMessage } from "@/lib/condominium-page"
import { loadPlatformTheme } from "@/lib/platform-theme"
import type { PermissionModel } from "@/models/permission-model"
import { createPermissionRepo } from "@/repositories/permission-repository"
import { cookies } from "next/headers"

const NO_ACCESS = "No tienes acceso a esta opción."

// Administración > Apariencia: color theme of the whole platform (D-038).
export default async function AparienciaPage() {
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()

  let permissions: PermissionModel[] = []
  let failure: unknown
  try {
    permissions = await createPermissionRepo({ cookie }).listMine()
  } catch (error) {
    failure = error
  }

  if (failure) return <AccessDeniedCard message={errorMessage(failure)} />
  if (!hasPermission(permissions, "/apariencia/acceso"))
    return <AccessDeniedCard message={NO_ACCESS} />

  const theme = await loadPlatformTheme()
  return <ThemePicker theme={theme} />
}
