import { Injectable } from '@/base/util/injectable'
import type {
  MinutesReview,
  MinutesSigner,
} from '@/domain/assembly/minutes-review'
import { sortSigners } from '@/domain/assembly/minutes-review'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'

const SIGNERS = { signers: true } as const
type MinutesRecord = Prisma.AssemblyMinutesGetPayload<{
  include: typeof SIGNERS
}>

const toReview = (record: MinutesRecord): MinutesReview => {
  const { signers, summaries, ...rest } = record
  return {
    ...rest,
    summaries: (summaries ?? {}) as Record<string, string>,
    signers: sortSigners(
      signers.map(
        (signer): MinutesSigner => ({
          attendeeId: signer.attendeeId,
          role: signer.role,
          position: signer.position,
          fullName: signer.fullName,
          userId: signer.userId,
          approvedAt: signer.approvedAt,
        }),
      ),
    ),
  }
}

@Injectable()
export class PrismaMinutesReviewRepository implements MinutesReviewRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async find(assemblyId: string): Promise<MinutesReview | null> {
    const record = await this.dbContext.client().assemblyMinutes.findUnique({
      where: { assemblyId },
      include: SIGNERS,
    })
    return record ? toReview(record) : null
  }

  save(review: MinutesReview): Promise<void> {
    const { signers, assemblyId, ...data } = review
    return this.dbContext.runInTransaction(async () => {
      const client = this.dbContext.client()
      await client.assemblyMinutes.upsert({
        where: { assemblyId },
        create: { assemblyId, ...data },
        update: data,
      })
      await client.assemblyMinutesSigners.deleteMany({
        where: { assemblyId },
      })
      await client.assemblyMinutesSigners.createMany({
        data: signers.map((signer) => ({
          id: randomUUID(),
          assemblyId,
          ...signer,
        })),
      })
    })
  }

  async approveSigner(
    assemblyId: string,
    attendeeId: string,
    at: Date,
  ): Promise<boolean> {
    const updated = await this.dbContext
      .client()
      .assemblyMinutesSigners.updateMany({
        where: { assemblyId, attendeeId, approvedAt: null },
        data: { approvedAt: at },
      })
    return updated.count === 1
  }

  async markApproved(review: MinutesReview): Promise<boolean> {
    const updated = await this.dbContext.client().assemblyMinutes.updateMany({
      where: { assemblyId: review.assemblyId, status: 'IN_REVIEW' },
      data: {
        status: 'APPROVED',
        approvedAt: review.approvedAt,
        approvedVia: review.approvedVia,
        pdfKey: review.pdfKey,
        pdfHash: review.pdfHash,
        signedKey: review.signedKey,
        signedFileName: review.signedFileName,
        signedContentType: review.signedContentType,
      },
    })
    return updated.count === 1
  }
}
