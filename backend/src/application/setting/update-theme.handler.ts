import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { PlatformSettingRepository } from '@/domain/setting/platform-setting-repository'
import type { UpdateThemeCommand } from './update-theme.command'
import { updateThemeSchema } from './update-theme.schema'

/** Platform setting: no condominium needs to be selected. */
@Injectable()
export class UpdateThemeHandler
  implements RequestHandler<UpdateThemeCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly settingRepository: PlatformSettingRepository,
  ) { }

  async handle(request: UpdateThemeCommand): Promise<IdResult> {
    this.authService.authorizedTo('/apariencia/editar')
    const input = this.validator.parse(updateThemeSchema, request.input)

    await this.settingRepository.saveTheme(input.theme)

    return { id: input.theme, message: 'Tema actualizado con éxito.' }
  }
}
