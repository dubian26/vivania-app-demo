import { Injectable } from '@/base/util/injectable'
import type { Proposal } from '@/domain/assembly/proposal'
import { ProposalRepository } from '@/domain/assembly/proposal-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { AssemblyProposals } from '@prisma/client'

const toDomain = (record: AssemblyProposals): Proposal => ({
  id: record.id,
  assemblyId: record.assemblyId,
  itemId: record.itemId,
  number: record.number,
  title: record.title,
  description: record.description,
  proposerName: record.proposerName,
  status: record.status,
  createdByName: record.createdByName,
  createdAt: record.createdAt,
  withdrawnAt: record.withdrawnAt,
})

@Injectable()
export class PrismaProposalRepository implements ProposalRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<Proposal[]> {
    const records = await this.dbContext.client().assemblyProposals.findMany(
      { where: { assemblyId }, orderBy: { number: 'asc' } },
    )
    return records.map(toDomain)
  }

  async findById(
    assemblyId: string,
    id: string,
  ): Promise<Proposal | null> {
    const record = await this.dbContext
      .client()
      .assemblyProposals.findFirst({ where: { id, assemblyId } })
    return record ? toDomain(record) : null
  }

  async insert(proposal: Omit<Proposal, 'number'>): Promise<Proposal> {
    const client = this.dbContext.client()
    // One numbering per assembly; the unique index guards a race.
    const key = `proposals:${proposal.assemblyId}`
    await client.$queryRaw`
      SELECT pg_advisory_xact_lock(hashtext(${key}))::text`
    const last = await client.assemblyProposals.aggregate({
      where: { assemblyId: proposal.assemblyId },
      _max: { number: true },
    })
    const record = await client.assemblyProposals.create({
      data: { ...proposal, number: (last._max.number ?? 0) + 1 },
    })
    return toDomain(record)
  }

  async withdraw(id: string, at: Date): Promise<void> {
    await this.dbContext.client().assemblyProposals.update({
      where: { id },
      data: { status: 'WITHDRAWN', withdrawnAt: at },
    })
  }
}
