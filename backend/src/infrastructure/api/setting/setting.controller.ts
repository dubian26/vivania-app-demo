import { GetThemeQuery } from '@/application/setting/get-theme.query'
import { Mediator } from '@/base/mediator'
import { Public } from '@/shared/decorators/public.decorator'
import { Controller, Get } from '@nestjs/common'

@Controller('settings')
export class SettingController {
  constructor(private readonly mediator: Mediator) { }

  // Default theme of the platform; each person can pick another one on
  // their device (D-038).
  @Public()
  @Get('theme')
  getTheme() {
    return this.mediator.send(new GetThemeQuery())
  }
}
