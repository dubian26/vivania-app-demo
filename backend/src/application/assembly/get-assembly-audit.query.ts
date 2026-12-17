import { Query } from '@/base/mediator'
import type { AuditDetail, AuditKind } from '@/domain/assembly/audit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetAssemblyAuditHandler } from './get-assembly-audit.handler'

export interface AuditEntryResult {
  seq: number
  kind: AuditKind
  at: Date
  actorName: string
  attendeeName: string | null
  /** First characters of the hash of the phone (F3-13), if any. */
  device: string | null
  userAgent: string | null
  detail: AuditDetail
  hash: string
}

export interface AssemblyAuditResult {
  /** True when every hash matches the chain (D-039). */
  intact: boolean
  /** First entry that does not match, if any. */
  brokenAt: number | null
  /** Hash of the last entry: it seals the whole trail. */
  lastHash: string | null
  entries: AuditEntryResult[]
}

export class GetAssemblyAuditQuery extends Query<AssemblyAuditResult> {
  readonly handlerType = GetAssemblyAuditHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
