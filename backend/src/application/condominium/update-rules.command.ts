import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { CondominiumRules } from '@/domain/condominium/condominium'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { UpdateRulesHandler } from './update-rules.handler'

export type UpdateRulesDTO = CondominiumRules

export class UpdateRulesCommand extends Command<IdResult> {
  readonly handlerType = UpdateRulesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: UpdateRulesDTO) {
    super()
  }
}
