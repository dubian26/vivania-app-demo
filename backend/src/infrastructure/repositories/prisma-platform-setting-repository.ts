import { Injectable } from '@/base/util/injectable'
import { PlatformSettingRepository } from '@/domain/setting/platform-setting-repository'
import { DEFAULT_THEME, isTheme, type Theme } from '@/domain/setting/theme'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'

// The table holds a single row (id 1), created by the migration.
const SETTINGS_ID = 1

@Injectable()
export class PrismaPlatformSettingRepository
  implements PlatformSettingRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async getTheme(): Promise<Theme> {
    const record = await this.dbContext
      .client()
      .platformSettings.findUnique({ where: { id: SETTINGS_ID } })
    // A theme removed from the code falls back to the default one.
    return isTheme(record?.theme) ? record.theme : DEFAULT_THEME
  }

  async saveTheme(theme: Theme): Promise<void> {
    await this.dbContext.client().platformSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, theme },
      update: { theme },
    })
  }
}
