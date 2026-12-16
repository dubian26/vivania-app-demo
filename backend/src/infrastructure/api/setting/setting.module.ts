import { GetThemeHandler } from '@/application/setting/get-theme.handler'
import { UpdateThemeHandler } from '@/application/setting/update-theme.handler'
import { Module } from '@nestjs/common'
import { SettingController } from './setting.controller'

@Module({
  controllers: [SettingController],
  providers: [GetThemeHandler, UpdateThemeHandler],
})
export class SettingModule {}
