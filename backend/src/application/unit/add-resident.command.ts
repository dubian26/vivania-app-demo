import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { ResidentRelation } from '@/domain/unit/unit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { AddResidentHandler } from './add-resident.handler'

export interface AddResidentDTO {
  unitId: string
  email: string
  relation: ResidentRelation
  // Required only when the email does not belong to an existing user.
  firstName?: string
  lastName?: string
  startDate?: string | null
}

export class AddResidentCommand extends Command<IdResult> {
  readonly handlerType = AddResidentHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: AddResidentDTO) {
    super()
  }
}
