import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import { DEFAULT_THEME, isThemeId, type ThemeId } from "@/lib/themes"

interface ThemeResponse {
  theme: string
}

// Settings of the whole platform (D-038).
class SettingRepository extends HttpClient {
  // Default theme of the platform. Public: the login page uses it too.
  async getTheme(): Promise<ThemeId> {
    const response = await this.http("GET", "/settings/theme", {
      cache: "no-store",
    })
    const result = await this.getData<ThemeResponse>(response)
    return isThemeId(result?.theme) ? result.theme : DEFAULT_THEME
  }

}

export const createSettingRepo = (options: HttpClientOptions = {}) =>
  new SettingRepository(options)
