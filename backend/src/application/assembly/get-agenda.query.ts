import { Query } from '@/base/mediator'
import type {
  AgendaItemStatus,
  MajorityType,
  VoteOption,
} from '@/domain/assembly/agenda-item'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAgendaHandler } from './get-agenda.handler'

export interface AgendaItemResult {
  id: string
  position: number
  title: string
  description: string | null
  vote: {
    question: string
    majority: MajorityType
    options?: string[]
    secret?: boolean
  } | null
  /** Answers a ballot may carry: VoteOption, or OPTION (D-034). */
  options: (VoteOption | 'OPTION')[]
  /** F3-08: progress on the day of the assembly. */
  status: AgendaItemStatus
  startedAt: Date | null
  finishedAt: Date | null
}

export interface AgendaResult {
  assemblyId: string
  /** False once the first item finished (D-024) or the assembly ended. */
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
