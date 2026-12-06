import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { EndResidentHandler } from './end-resident.handler'

export interface EndResidentDTO {
  unitId: string
  residentId: string
  /** ISO day (YYYY-MM-DD); may be in the future (scheduled end). */
  endDate: string
}

export class EndResidentCommand extends Command<IdResult> {
  readonly handlerType = EndResidentHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: EndResidentDTO) {
    super()
  }
}
