import { Command, Query } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import type {
  MinutesApproval,
  MinutesStatus,
  SignerRole,
} from '@/domain/assembly/minutes-review'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import {
  ApproveMyMinutesHandler,
  GetMinutesReviewHandler,
  GetMyMinutesFileHandler,
  GetSignedMinutesHandler,
  SaveMinutesReviewHandler,
  SignedMinutesHandler,
  SubmitMinutesHandler,
} from './minutes-review.handlers'

export interface MinutesReviewResult {
  assemblyId: string
  status: MinutesStatus
  observations: string | null
  /** Summary of each agenda item, by item id. */
  summaries: Record<string, string>
  signers: {
    attendeeId: string
    role: SignerRole
    fullName: string
    hasAccount: boolean
    approvedAt: Date | null
  }[]
  /** Who can be chosen as signer. */
  attendees: { id: string; fullName: string; hasAccount: boolean }[]
  items: { id: string; position: number; title: string; treated: boolean }[]
  /** All signers have an account: they can approve online. */
  onlineApproval: boolean
  submittedAt: Date | null
  approvedAt: Date | null
  approvedVia: MinutesApproval | null
  pdfHash: string | null
  signedFileName: string | null
}

export class GetMinutesReviewQuery extends Query<MinutesReviewResult> {
  readonly handlerType = GetMinutesReviewHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export interface SaveMinutesReviewDTO {
  assemblyId: string
  presidentId: string | null
  secretaryId: string | null
  commissionIds: string[]
  summaries: Record<string, string>
  observations: string | null
}

export class SaveMinutesReviewCommand extends Command<IdResult> {
  readonly handlerType = SaveMinutesReviewHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SaveMinutesReviewDTO) {
    super()
  }
}

export class SubmitMinutesCommand extends Command<IdResult> {
  readonly handlerType = SubmitMinutesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export interface SignedMinutesDTO {
  assemblyId: string
  /** Key of a completed upload (POST /uploads): the signed scan. */
  uploadKey: string
}

export class SignedMinutesCommand extends Command<IdResult> {
  readonly handlerType = SignedMinutesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: SignedMinutesDTO) {
    super()
  }
}

export class GetSignedMinutesQuery extends Query<FileResult> {
  readonly handlerType = GetSignedMinutesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export class ApproveMyMinutesCommand extends Command<IdResult> {
  readonly handlerType = ApproveMyMinutesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}

export class GetMyMinutesFileQuery extends Query<FileResult> {
  readonly handlerType = GetMyMinutesFileHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
