import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import { DEFAULT_THEME, isThemeId, type ThemeId } from "@/lib/themes"
import type { IdResult } from "@/models/id-result"

interface ThemeResponse {
  theme: string
}

// Settings of the whole platform (D-038).
class SettingRepository extends HttpClient {
  // Public: the login page is painted with the theme too.
  async getTheme(): Promise<ThemeId> {
    const response = await this.http("GET", "/settings/theme", {
      cache: "no-store",
    })
    const result = await this.getData<ThemeResponse>(response)
    return isThemeId(result?.theme) ? result.theme : DEFAULT_THEME
  }

  async updateTheme(theme: ThemeId): Promise<IdResult | undefined> {
    const response = await this.http("PUT", "/settings/theme", {
      body: { theme },
    })
    return this.getData<IdResult>(response)
  }
}

export const createSettingRepo = (options: HttpClientOptions = {}) =>
  new SettingRepository(options)
