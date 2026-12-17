import { Injectable } from '@/base/util/injectable'
import {
  AUDIT_KINDS,
  sealAudit,
  type AuditDetail,
  type AuditDraft,
  type AuditEntry,
  type AuditKind,
} from '@/domain/assembly/audit'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'

type AuditRecord = Prisma.AssemblyAuditGetPayload<object>

const toKind = (kind: string): AuditKind =>
  (AUDIT_KINDS as readonly string[]).includes(kind)
    ? (kind as AuditKind)
    : 'CHECK_IN'

const toEntry = (record: AuditRecord): AuditEntry => ({
  id: record.id,
  assemblyId: record.assemblyId,
  seq: record.seq,
  kind: toKind(record.kind),
  at: record.at,
  actorId: record.actorId,
  actorName: record.actorName,
  attendeeId: record.attendeeId,
  attendeeName: record.attendeeName,
  deviceHash: record.deviceHash,
  userAgent: record.userAgent,
  detail: record.detail as AuditDetail,
  prevHash: record.prevHash,
  hash: record.hash,
})

@Injectable()
export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  append(draft: AuditDraft): Promise<AuditEntry> {
    return this.dbContext.runInTransaction(async () => {
      const client = this.dbContext.client()
      // One writer per assembly: the next seq and prevHash stay exact.
      await client.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtext(${draft.assemblyId}))::text`
      const last = await client.assemblyAudit.findFirst({
        where: { assemblyId: draft.assemblyId },
        orderBy: { seq: 'desc' },
        select: { seq: true, hash: true },
      })
      const entry = sealAudit(randomUUID(), draft, last)
      await client.assemblyAudit.create({
        data: {
          ...entry,
          detail: entry.detail,
        },
      })
      return entry
    })
  }

  async listByAssembly(assemblyId: string): Promise<AuditEntry[]> {
    const records = await this.dbContext.client().assemblyAudit.findMany({
      where: { assemblyId },
      orderBy: { seq: 'asc' },
    })
    return records.map(toEntry)
  }
}
