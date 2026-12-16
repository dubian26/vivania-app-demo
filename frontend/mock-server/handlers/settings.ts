import { DEFAULT_THEME, isThemeId } from "@/lib/themes"
import type { IdResult } from "@/models/id-result"
import { authorize, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { db } from "../store"

// GET /settings/theme — public, like the backend (the login page uses it).
export function getTheme(): { theme: string } {
  const theme = db().theme
  return { theme: isThemeId(theme) ? theme : DEFAULT_THEME }
}

// PUT /settings/theme — platform setting, no condominium needed.
export async function updateTheme(ctx: MockContext): Promise<IdResult> {
  const context = await requireContext(ctx)
  authorize(context, "/apariencia/editar")

  const body = await ctx.body<{ theme?: unknown }>()
  if (!isThemeId(body.theme)) {
    const detail = { property: "theme", message: "El tema no es válido" }
    throw Errors.validation([detail])
  }

  db().theme = body.theme
  return { id: body.theme, message: "Tema actualizado con éxito." }
}
