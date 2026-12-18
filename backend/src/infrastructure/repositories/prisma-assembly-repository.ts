import { Injectable } from '@/base/util/injectable'
import { Assembly } from '@/domain/assembly/assembly'
import {
  AssemblyRepository,
  AssemblySearchModel,
} from '@/domain/assembly/assembly-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { Assemblies, Prisma } from '@prisma/client'

const toDomain = (record: Assemblies) =>
  Assembly.fromDB({
    id: record.id,
    condominiumId: record.condominiumId,
    type: record.type,
    modality: record.modality,
    scheduledAt: record.scheduledAt,
    location: record.location,
    status: record.status,
    convenedAt: record.convenedAt,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    agendaLockedAt: record.agendaLockedAt,
    secondCallOf: record.secondCallOf,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  })

const filter = (
  params: Omit<AssemblySearchModel, 'skip' | 'take'>,
): Prisma.AssembliesWhereInput => {
  const where: Prisma.AssembliesWhereInput = {
    condominiumId: params.condominiumId,
  }
  if (params.status) where.status = params.status
  return where
}

@Injectable()
export class PrismaAssemblyRepository implements AssemblyRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async findById(
    condominiumId: string,
    id: string,
  ): Promise<Assembly | null> {
    const record = await this.dbContext.client().assemblies.findFirst({
      where: { id, condominiumId },
    })
    return record ? toDomain(record) : null
  }

  async findSecondCall(
    condominiumId: string,
    firstCallId: string,
  ): Promise<Assembly | null> {
    const record = await this.dbContext.client().assemblies.findFirst({
      where: { condominiumId, secondCallOf: firstCallId },
    })
    return record ? toDomain(record) : null
  }

  async findForPass(id: string): Promise<Assembly | null> {
    const record = await this.dbContext.client().assemblies.findUnique({
      where: { id },
    })
    return record ? toDomain(record) : null
  }

  async search(params: AssemblySearchModel): Promise<Assembly[]> {
    const records = await this.dbContext.client().assemblies.findMany({
      skip: params.skip,
      take: params.take,
      where: filter(params),
      orderBy: [{ scheduledAt: 'desc' }, { id: 'asc' }],
    })
    return records.map(toDomain)
  }

  async totalRows(
    params: Omit<AssemblySearchModel, 'skip' | 'take'>,
  ): Promise<number> {
    return this.dbContext.client().assemblies.count({ where: filter(params) })
  }

  async insert(assembly: Assembly): Promise<void> {
    await this.dbContext.client().assemblies.create({ data: assembly.toDB() })
  }

  async update(assembly: Assembly): Promise<void> {
    const { id, condominiumId, ...data } = assembly.toDB()
    await this.dbContext.client().assemblies.update({
      where: { id, condominiumId },
      data,
    })
  }
}
