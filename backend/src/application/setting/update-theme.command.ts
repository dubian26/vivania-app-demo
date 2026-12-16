import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UpdateThemeHandler } from './update-theme.handler'

export interface UpdateThemeDTO {
  theme: string
}

export class UpdateThemeCommand extends Command<IdResult> {
  readonly handlerType = UpdateThemeHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateThemeDTO) {
    super()
  }
}
