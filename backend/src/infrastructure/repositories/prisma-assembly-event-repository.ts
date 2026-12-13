import { Injectable } from '@/base/util/injectable'
import type { AssemblyEvent } from '@/domain/assembly/assembly-event'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'

@Injectable()
export class PrismaAssemblyEventRepository implements AssemblyEventRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<AssemblyEvent[]> {
    const records = await this.dbContext.client().assemblyEvents.findMany({
      where: { assemblyId },
      orderBy: [{ at: 'asc' }, { seq: 'asc' }],
    })
    return records.map((record) => ({
      id: record.id,
      assemblyId: record.assemblyId,
      type: record.type,
      itemId: record.itemId,
      itemTitle: record.itemTitle,
      userId: record.userId,
      userName: record.userName,
      at: record.at,
    }))
  }

  async insertMany(events: AssemblyEvent[]): Promise<void> {
    if (events.length === 0) return
    await this.dbContext.client().assemblyEvents.createMany({ data: events })
  }
}
