import { Injectable } from '@/base/util/injectable'
import { roundCoefficient, Unit } from '@/domain/unit/unit'
import {
  startOfToday,
  UnitResident,
  UnitResidentDetail,
} from '@/domain/unit/unit-resident'
import {
  MyUnit,
  RollSource,
  UnitRepository,
  UnitSearchModel,
  UnitSummary,
} from '@/domain/unit/unit-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { Prisma, Units } from '@prisma/client'

type UnitWithResidents = Prisma.UnitsGetPayload<{
  include: ReturnType<typeof residentsInclude>
}>

/** Prisma aggregates return Decimal | null; coefficients use 6 decimals. */
const toCoefficient = (value: Prisma.Decimal | null) => {
  const number = Number(value ?? 0)
  return roundCoefficient(number)
}

const toProps = (record: Units) => ({
  id: record.id,
  condominiumId: record.condominiumId,
  type: record.type,
  tower: record.tower,
  number: record.number,
  area: record.area === null ? null : Number(record.area),
  coefficient: Number(record.coefficient),
  active: record.active,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
})

const toDomain = (record: Units | UnitWithResidents) =>
  Unit.fromDB(
    toProps(record),
    'residents' in record
      ? record.residents.map((resident) => ({
          id: resident.id,
          userId: resident.userId,
          fullName: `${resident.user.firstName} ${resident.user.lastName}`,
          relation: resident.relation,
        }))
      : [],
  )

/** Links without an end date or whose end date has not passed. */
const currentLinks = (): Prisma.UnitResidentsWhereInput => {
  const today = startOfToday()
  return { OR: [{ endDate: null }, { endDate: { gte: today } }] }
}

/** Units list only the people currently linked (history is in the dialog). */
const residentsInclude = () =>
  ({
    residents: {
      where: currentLinks(),
      include: { user: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: 'asc' },
    },
  }) satisfies Prisma.UnitsInclude

const toRecord = (unit: Unit) => {
  const props = unit.toDB()
  return {
    ...props,
    area: props.area === null ? null : props.area.toFixed(2),
    coefficient: props.coefficient.toFixed(6),
  }
}

@Injectable()
export class PrismaUnitRepository implements UnitRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async findById(condominiumId: string, id: string): Promise<Unit | null> {
    const record = await this.dbContext.client().units.findFirst({
      where: { id, condominiumId },
      include: residentsInclude(),
    })
    return record ? toDomain(record) : null
  }

  async findByNumber(
    condominiumId: string,
    tower: string,
    number: string,
  ): Promise<Unit | null> {
    const record = await this.dbContext.client().units.findUnique({
      where: { condominiumId_tower_number: { condominiumId, tower, number } },
    })
    return record ? toDomain(record) : null
  }

  async listAll(condominiumId: string): Promise<Unit[]> {
    const records = await this.dbContext
      .client()
      .units.findMany({ where: { condominiumId } })
    return records.map(toDomain)
  }

  async search(params: UnitSearchModel): Promise<Unit[]> {
    const records = await this.dbContext.client().units.findMany({
      skip: params.skip,
      take: params.take,
      where: this.searchFilter(params),
      include: residentsInclude(),
      orderBy: [{ tower: 'asc' }, { number: 'asc' }, { id: 'asc' }],
    })
    return records.map(toDomain)
  }

  async totalRows(
    params: Omit<UnitSearchModel, 'skip' | 'take'>,
  ): Promise<number> {
    return this.dbContext
      .client()
      .units.count({ where: this.searchFilter(params) })
  }

  private searchFilter(
    params: Omit<UnitSearchModel, 'skip' | 'take'>,
  ): Prisma.UnitsWhereInput {
    const where: Prisma.UnitsWhereInput = {
      condominiumId: params.condominiumId,
    }
    if (params.type) where.type = params.type

    const search = params.search?.trim()
    if (search) {
      where.OR = [
        { number: { contains: search, mode: 'insensitive' } },
        { tower: { contains: search, mode: 'insensitive' } },
        {
          residents: {
            some: {
              ...currentLinks(),
              user: {
                OR: [
                  { firstName: { contains: search, mode: 'insensitive' } },
                  { lastName: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
        },
      ]
    }
    return where
  }

  async sumCoefficients(
    condominiumId: string,
    excludeUnitId?: string,
  ): Promise<number> {
    const result = await this.dbContext.client().units.aggregate({
      where: {
        condominiumId,
        active: true,
        ...(excludeUnitId ? { id: { not: excludeUnitId } } : {}),
      },
      _sum: { coefficient: true },
    })
    return toCoefficient(result._sum.coefficient)
  }

  async summary(condominiumId: string): Promise<UnitSummary> {
    const client = this.dbContext.client()
    const pendingWhere = { condominiumId, active: true, coefficient: 0 }
    const [totalUnits, active, pendingUnits, byType] = await Promise.all([
      client.units.count({ where: { condominiumId } }),
      client.units.aggregate({
        where: { condominiumId, active: true },
        _count: { _all: true },
        _sum: { coefficient: true, area: true },
      }),
      client.units.count({ where: pendingWhere }),
      client.units.groupBy({
        by: ['type'],
        where: { condominiumId, active: true },
        _count: { _all: true },
        _sum: { coefficient: true },
        orderBy: { type: 'asc' },
      }),
    ])

    return {
      totalUnits,
      activeUnits: active._count._all,
      totalCoefficient: toCoefficient(active._sum.coefficient),
      totalArea: Number(active._sum.area ?? 0),
      pendingUnits,
      byType: byType.map((group) => ({
        type: group.type,
        count: group._count._all,
        coefficient: toCoefficient(group._sum.coefficient),
      })),
    }
  }

  async insert(unit: Unit): Promise<void> {
    await this.dbContext.client().units.create({ data: toRecord(unit) })
  }

  async update(unit: Unit): Promise<void> {
    const { id, ...data } = toRecord(unit)
    await this.dbContext.client().units.update({ where: { id }, data })
  }

  async listByUser(condominiumId: string, userId: string): Promise<MyUnit[]> {
    const current = currentLinks()
    const records = await this.dbContext.client().units.findMany({
      where: {
        condominiumId,
        active: true,
        residents: { some: { userId, ...current } },
      },
      include: {
        residents: {
          where: current,
          include: { user: { select: { firstName: true, lastName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ tower: 'asc' }, { number: 'asc' }, { id: 'asc' }],
    })

    return records.map((record) => {
      const mine = record.residents.find((r) => r.userId === userId)
      const others = record.residents.filter((r) => r.userId !== userId)
      const props = toProps(record)
      return {
        id: props.id,
        type: props.type,
        tower: props.tower,
        number: props.number,
        area: props.area,
        coefficient: props.coefficient,
        relation: mine!.relation,
        startDate: mine!.startDate,
        others: others.map((other) => ({
          fullName: `${other.user.firstName} ${other.user.lastName}`,
          relation: other.relation,
        })),
      }
    })
  }

  async listRollSources(condominiumId: string): Promise<RollSource[]> {
    const records = await this.dbContext.client().units.findMany({
      where: { condominiumId, active: true },
      include: {
        residents: {
          where: { relation: 'OWNER', ...currentLinks() },
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ tower: 'asc' }, { number: 'asc' }, { id: 'asc' }],
    })

    return records.map((record) => ({
      unitId: record.id,
      type: record.type,
      tower: record.tower,
      number: record.number,
      coefficient: Number(record.coefficient),
      owners: record.residents.map((owner) => ({
        userId: owner.userId,
        fullName: `${owner.user.firstName} ${owner.user.lastName}`,
        email: owner.user.email,
      })),
    }))
  }

  async listResidents(unitId: string): Promise<UnitResidentDetail[]> {
    const records = await this.dbContext.client().unitResidents.findMany({
      where: { unitId },
      include: {
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
            active: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    })
    return records.map((record) => ({
      id: record.id,
      unitId: record.unitId,
      userId: record.userId,
      relation: record.relation,
      startDate: record.startDate,
      endDate: record.endDate,
      email: record.user.email,
      firstName: record.user.firstName,
      lastName: record.user.lastName,
      userActive: record.user.active,
    }))
  }

  async findResident(
    unitId: string,
    residentId: string,
  ): Promise<UnitResident | null> {
    const record = await this.dbContext.client().unitResidents.findFirst({
      where: { id: residentId, unitId },
    })
    return record ? UnitResident.fromDB(record) : null
  }

  async findCurrentResidentByUser(
    unitId: string,
    userId: string,
  ): Promise<UnitResident | null> {
    const record = await this.dbContext.client().unitResidents.findFirst({
      where: { unitId, userId, ...currentLinks() },
    })
    return record ? UnitResident.fromDB(record) : null
  }

  async insertResident(resident: UnitResident): Promise<void> {
    await this.dbContext
      .client()
      .unitResidents.create({ data: resident.toDB() })
  }

  async updateResident(resident: UnitResident): Promise<void> {
    const { id, ...data } = resident.toDB()
    await this.dbContext
      .client()
      .unitResidents.update({ where: { id }, data })
  }
}
