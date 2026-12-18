import { Injectable } from '@/base/util/injectable'
import { AgendaItem } from '@/domain/assembly/agenda-item'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { AgendaItems } from '@prisma/client'

const toDomain = (record: AgendaItems) =>
  AgendaItem.fromDB({
    id: record.id,
    assemblyId: record.assemblyId,
    position: record.position,
    title: record.title,
    description: record.description,
    vote:
      record.question && record.majority
        ? {
            question: record.question,
            majority: record.majority,
            options: record.options,
            secret: record.voteSecret,
          }
        : null,
    status: record.status,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  })

const toRecord = (item: AgendaItem) => {
  const { vote, ...data } = item.toDB()
  return {
    ...data,
    question: vote?.question ?? null,
    majority: vote?.majority ?? null,
    options: vote?.options ?? [],
    voteSecret: vote?.secret ?? false,
  }
}

@Injectable()
export class PrismaAgendaRepository implements AgendaRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<AgendaItem[]> {
    const records = await this.dbContext.client().agendaItems.findMany({
      where: { assemblyId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    })
    return records.map(toDomain)
  }

  async findById(
    assemblyId: string,
    id: string,
  ): Promise<AgendaItem | null> {
    const record = await this.dbContext.client().agendaItems.findFirst({
      where: { id, assemblyId },
    })
    return record ? toDomain(record) : null
  }

  async insert(item: AgendaItem): Promise<void> {
    await this.dbContext.client().agendaItems.create({ data: toRecord(item) })
  }

  async update(item: AgendaItem): Promise<void> {
    const record = toRecord(item)
    await this.dbContext.client().agendaItems.update({
      where: { id: record.id, assemblyId: record.assemblyId },
      data: {
        title: record.title,
        description: record.description,
        question: record.question,
        majority: record.majority,
        options: record.options,
        voteSecret: record.voteSecret,
        status: record.status,
        startedAt: record.startedAt,
        finishedAt: record.finishedAt,
        updatedAt: record.updatedAt,
      },
    })
  }

  async delete(assemblyId: string, id: string): Promise<void> {
    await this.dbContext.client().agendaItems.deleteMany({
      where: { id, assemblyId },
    })
  }

  async savePositions(items: AgendaItem[]): Promise<void> {
    for (const item of items) {
      await this.dbContext.client().agendaItems.update({
        where: { id: item.id, assemblyId: item.assemblyId },
        data: { position: item.position, updatedAt: new Date() },
      })
    }
  }

  async insertMany(items: AgendaItem[]): Promise<void> {
    await this.dbContext.client().agendaItems.createMany({
      data: items.map(toRecord),
    })
  }
}
