import { SearchModel } from '@/base/models/search-model'
import { Injectable } from '@/base/util/injectable'
import { Condominium } from '@/domain/condominium/condominium'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { Condominiums, Prisma } from '@prisma/client'

const toDomain = (record: Condominiums) =>
  Condominium.fromDB({
    ...record,
    quorumPercent: Number(record.quorumPercent),
    qualifiedMajorityPercent: Number(record.qualifiedMajorityPercent),
  })

const toRecord = (condominium: Condominium) => {
  const props = condominium.toDB()
  return {
    ...props,
    quorumPercent: props.quorumPercent.toFixed(2),
    qualifiedMajorityPercent: props.qualifiedMajorityPercent.toFixed(2),
  }
}

@Injectable()
export class PrismaCondominiumRepository implements CondominiumRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async findById(id: string): Promise<Condominium | null> {
    const record = await this.dbContext
      .client()
      .condominiums.findUnique({ where: { id } })
    return record ? toDomain(record) : null
  }

  async findByTaxId(taxId: string): Promise<Condominium | null> {
    const record = await this.dbContext
      .client()
      .condominiums.findUnique({ where: { taxId } })
    return record ? toDomain(record) : null
  }

  async listActive(): Promise<Condominium[]> {
    const records = await this.dbContext.client().condominiums.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    })
    return records.map(toDomain)
  }

  async search(params: SearchModel): Promise<Condominium[]> {
    const records = await this.dbContext.client().condominiums.findMany({
      skip: params.skip,
      take: params.take,
      where: this.searchFilter(params.search),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    })
    return records.map(toDomain)
  }

  async totalRows(params: Pick<SearchModel, 'search'>): Promise<number> {
    return this.dbContext.client().condominiums.count({
      where: this.searchFilter(params.search),
    })
  }

  private searchFilter(
    search?: string,
  ): Prisma.CondominiumsWhereInput | undefined {
    if (!search) return undefined
    return {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { taxId: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
      ],
    }
  }

  async insert(condominium: Condominium): Promise<void> {
    await this.dbContext
      .client()
      .condominiums.create({ data: toRecord(condominium) })
  }

  async update(condominium: Condominium): Promise<void> {
    const { id, ...data } = toRecord(condominium)
    await this.dbContext.client().condominiums.update({ where: { id }, data })
  }
}
