import { Injectable } from '@/base/util/injectable'
import type { AssemblyNotice, RollUnit } from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'

@Injectable()
export class PrismaAssemblyRollRepository implements AssemblyRollRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async insertRoll(units: RollUnit[]): Promise<void> {
    const client = this.dbContext.client()
    await client.assemblyRollUnits.createMany({
      data: units.map((unit) => ({
        id: unit.id,
        assemblyId: unit.assemblyId,
        unitId: unit.unitId,
        type: unit.type,
        tower: unit.tower,
        number: unit.number,
        coefficient: unit.coefficient.toFixed(6),
      })),
    })
    await client.assemblyRollOwners.createMany({
      data: units.flatMap((unit) =>
        unit.owners.map((owner) => ({ ...owner, rollUnitId: unit.id })),
      ),
    })
  }

  async listRoll(assemblyId: string): Promise<RollUnit[]> {
    const records = await this.dbContext.client().assemblyRollUnits.findMany({
      where: { assemblyId },
      include: { owners: { orderBy: { fullName: 'asc' } } },
      orderBy: [{ tower: 'asc' }, { number: 'asc' }, { id: 'asc' }],
    })
    return records.map((record) => ({
      id: record.id,
      assemblyId: record.assemblyId,
      unitId: record.unitId,
      type: record.type,
      tower: record.tower,
      number: record.number,
      coefficient: Number(record.coefficient),
      owners: record.owners.map((owner) => ({
        userId: owner.userId,
        fullName: owner.fullName,
        email: owner.email,
      })),
    }))
  }

  async listAssemblyIdsOfOwner(userId: string): Promise<string[]> {
    const records = await this.dbContext.client().assemblyRollUnits.findMany({
      where: { owners: { some: { userId } } },
      select: { assemblyId: true },
      distinct: ['assemblyId'],
    })
    return records.map((record) => record.assemblyId)
  }

  async listNotices(assemblyId: string): Promise<AssemblyNotice[]> {
    const records = await this.dbContext.client().assemblyNotices.findMany({
      where: { assemblyId },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
    })
    return records
  }

  async saveNotices(notices: AssemblyNotice[]): Promise<void> {
    const client = this.dbContext.client()
    for (const notice of notices) {
      const { id, assemblyId, userId, ...data } = notice
      await client.assemblyNotices.upsert({
        where: { assemblyId_userId: { assemblyId, userId } },
        create: { id, assemblyId, userId, ...data },
        update: data,
      })
    }
  }
}
