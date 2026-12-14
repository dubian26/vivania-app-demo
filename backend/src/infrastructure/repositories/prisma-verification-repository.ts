import { Injectable } from '@/base/util/injectable'
import type {
  Verification,
  VerificationResult,
} from '@/domain/assembly/verification'
import { VerificationError } from '@/domain/assembly/verification-error'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'

type Record = Prisma.AssemblyVerificationsGetPayload<object>

const toDomain = (record: Record): Verification => ({
  id: record.id,
  assemblyId: record.assemblyId,
  number: record.number,
  secret: record.secret,
  openedBy: record.openedBy,
  openedByName: record.openedByName,
  openedAt: record.openedAt,
  closesAt: record.closesAt,
  closedAt: record.closedAt,
  result:
    record.closedAt === null
      ? null
      : {
          presentCoefficient: Number(record.presentCoefficient ?? 0),
          presentPercent: Number(record.presentPercent ?? 0),
          requiredPercent: Number(record.requiredPercent ?? 0),
          reached: record.reached ?? false,
          confirmed: record.confirmed ?? 0,
          absent: record.absent ?? 0,
        },
})

@Injectable()
export class PrismaVerificationRepository implements VerificationRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<Verification[]> {
    const records = await this.dbContext
      .client()
      .assemblyVerifications.findMany({
        where: { assemblyId },
        orderBy: { number: 'asc' },
      })
    return records.map(toDomain)
  }

  async insert(verification: Verification): Promise<void> {
    await this.dbContext.client().assemblyVerifications.create({
      data: {
        id: verification.id,
        assemblyId: verification.assemblyId,
        number: verification.number,
        secret: verification.secret,
        openedBy: verification.openedBy,
        openedByName: verification.openedByName,
        openedAt: verification.openedAt,
        closesAt: verification.closesAt,
      },
    })
  }

  async close(id: string, closedAt: Date): Promise<boolean> {
    const updated = await this.dbContext
      .client()
      .assemblyVerifications.updateMany({
        where: { id, closedAt: null },
        data: { closedAt },
      })
    return updated.count === 1
  }

  async saveResult(id: string, result: VerificationResult): Promise<void> {
    await this.dbContext.client().assemblyVerifications.update({
      where: { id },
      data: {
        presentCoefficient: result.presentCoefficient.toFixed(6),
        presentPercent: result.presentPercent.toFixed(4),
        requiredPercent: result.requiredPercent.toFixed(2),
        reached: result.reached,
        confirmed: result.confirmed,
        absent: result.absent,
      },
    })
  }

  async confirmedIds(verificationId: string): Promise<Set<string>> {
    const records = await this.dbContext
      .client()
      .assemblyVerificationConfirmations.findMany({
        where: { verificationId },
        select: { attendeeId: true },
      })
    return new Set(records.map((record) => record.attendeeId))
  }

  async confirm(
    verificationId: string,
    attendeeId: string,
    at: Date,
  ): Promise<void> {
    try {
      await this.dbContext.client().assemblyVerificationConfirmations.create({
        data: { verificationId, attendeeId, at },
      })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw VerificationError.AlreadyConfirmed()
      }
      throw error
    }
  }

  async countConfirmations(assemblyId: string): Promise<number> {
    return this.dbContext.client().assemblyVerificationConfirmations.count({
      where: { verification: { assemblyId } },
    })
  }
}
