import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetThemeHandler, type ThemeModel } from './get-theme.handler'

export class GetThemeQuery extends Query<ThemeModel> {
  readonly handlerType = GetThemeHandler
  readonly behaviorTypes = [LoggingBehavior]
}
