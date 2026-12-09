import { Query } from '@/base/mediator'
import type { MajorityType, VoteOption } from '@/domain/assembly/agenda-item'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAgendaHandler } from './get-agenda.handler'

export interface AgendaItemResult {
  id: string
  position: number
  title: string
  description: string | null
  vote: { question: string; majority: MajorityType } | null
  options: VoteOption[]
}

export interface AgendaResult {
  assemblyId: string
  /** False once convened: the announced agenda no longer changes. */
  editable: boolean
  /** From the rules (reglamento); applied when voting (Phase 3). */
  qualifiedMajorityPercent: number
  items: AgendaItemResult[]
}

export class GetAgendaQuery extends Query<AgendaResult> {
  readonly handlerType = GetAgendaHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
