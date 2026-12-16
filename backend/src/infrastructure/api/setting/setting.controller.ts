import { GetThemeQuery } from '@/application/setting/get-theme.query'
import {
  UpdateThemeCommand,
  type UpdateThemeDTO,
} from '@/application/setting/update-theme.command'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import { Public } from '@/shared/decorators/public.decorator'
import { Body, Controller, Get, Put } from '@nestjs/common'

@Controller('settings')
export class SettingController {
  constructor(private readonly mediator: Mediator) { }

  @Public()
  @Get('theme')
  getTheme() {
    return this.mediator.send(new GetThemeQuery())
  }

  @Put('theme')
  updateTheme(@Body() req: UpdateThemeDTO): Promise<IdResult> {
    return this.mediator.send(new UpdateThemeCommand(req))
  }
}
