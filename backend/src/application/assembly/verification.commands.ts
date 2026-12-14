import { Command, Query } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import {
  CloseVerificationHandler,
  GetVerificationCodeHandler,
  ListVerificationsHandler,
  OpenVerificationHandler,
} from './verification.handlers'
import type { VerificationView } from './verification.result'

export class OpenVerificationCommand extends Command<IdResult> {
  readonly handlerType = OpenVerificationHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export class CloseVerificationCommand extends Command<IdResult> {
  readonly handlerType = CloseVerificationHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}

export interface VerificationsResult {
  current: VerificationView | null
  /** Closed ones, newest first (F3-14). */
  history: VerificationView[]
}

export class ListVerificationsQuery extends Query<VerificationsResult> {
  readonly handlerType = ListVerificationsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export interface VerificationCodeResult {
  verificationId: string
  number: number
  /** Goes in the room QR; changes every 20 s. */
  code: string
  slotEndsAt: Date
  closesAt: Date
  confirmed: number
}

export class GetVerificationCodeQuery extends Query<VerificationCodeResult> {
  readonly handlerType = GetVerificationCodeHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
