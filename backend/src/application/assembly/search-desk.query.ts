import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { SearchDeskHandler } from './search-desk.handler'

export interface DeskSearchDTO {
  assemblyId: string
  q: string
}

/** A person the operator may register by hand (F3-02). */
export interface DeskCandidate {
  subject: string
  fullName: string
  /** Units or proxies that identify them, in plain words. */
  detail: string
  registered: boolean
}

export class SearchDeskQuery extends Query<DeskCandidate[]> {
  readonly handlerType = SearchDeskHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: DeskSearchDTO) {
    super()
  }
}
