import { Command, Query } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type { AssemblyStatus, AssemblyType } from '@/domain/assembly/assembly'
import type { MajorityType } from '@/domain/assembly/agenda-item'
import type { BallotChoice, CannotVote } from '@/domain/assembly/voting'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import {
  CastVoteHandler,
  ConfirmPresenceHandler,
  GetPassHandler,
  LeaveByPassHandler,
} from './pass.handlers'

export interface PassInput {
  token: string
  /** Random key the browser keeps for this device (F3-13). */
  deviceKey: string
  /** Code read from the room QR (F3-06). */
  code?: string
  /** F3-09: the voting and the option chosen. */
  votingId?: string
  choice?: BallotChoice
  /** D-034: index of the answer when choice is OPTION. */
  option?: number
}

export type PassState = 'NOT_REGISTERED' | 'PRESENT' | 'ABSENT' | 'LEFT'
/** Whether the pass is bound to this device, to another or to none. */
export type PassDevice = 'THIS' | 'OTHER' | 'NONE'

export interface PassResult {
  assemblyId: string
  type: AssemblyType
  scheduledAt: Date
  location: string
  status: AssemblyStatus
  fullName: string | null
  state: PassState
  device: PassDevice
  /** The open verification and whether this person already confirmed. */
  verification: {
    id: string
    number: number
    closesAt: Date
    confirmed: boolean
  } | null
  canLeave: boolean
  /** F3-09 (D-033): the open voting, what this person voted or why not. */
  voting: {
    id: string
    itemPosition: number
    itemTitle: string
    question: string
    majority: MajorityType
    /** D-034: answers of a multiple-choice question; [] = Sí/No. */
    options: string[]
    /**
     * F5-02 (D-044): secret; once voted, `choice` stays null because
     * not even the server knows what this person voted.
     */
    secret: boolean
    choice: BallotChoice | null
    option: number | null
    cannotVote: CannotVote | null
  } | null
}

export class GetPassQuery extends Query<PassResult> {
  readonly handlerType = GetPassHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: PassInput) {
    super()
  }
}

export class ConfirmPresenceCommand extends Command<IdResult> {
  readonly handlerType = ConfirmPresenceHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: PassInput) {
    super()
  }
}

export class LeaveByPassCommand extends Command<IdResult> {
  readonly handlerType = LeaveByPassHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: PassInput) {
    super()
  }
}

export class CastVoteCommand extends Command<IdResult> {
  readonly handlerType = CastVoteHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: PassInput) {
    super()
  }
}
