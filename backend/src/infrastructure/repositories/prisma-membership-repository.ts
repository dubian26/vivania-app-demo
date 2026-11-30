import { Injectable } from '@/base/util/injectable'
import { Membership, MembershipDetail } from '@/domain/membership/membership'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { Prisma } from '@prisma/client'

const detailInclude = {
  user: { select: { email: true, firstName: true, lastName: true } },
  role: { select: { name: true } },
  condominium: { select: { name: true, city: true, active: true } },
} satisfies Prisma.MembershipsInclude

type DetailRecord = Prisma.MembershipsGetPayload<{
  include: typeof detailInclude
}>

const toDetail = (record: DetailRecord): MembershipDetail => ({
  id: record.id,
  userId: record.userId,
  condominiumId: record.condominiumId,
  roleId: record.roleId,
  active: record.active,
  createdAt: record.createdAt,
  userEmail: record.user.email,
  userFirstName: record.user.firstName,
  userLastName: record.user.lastName,
  roleName: record.role.name,
  condominiumName: record.condominium.name,
  condominiumCity: record.condominium.city,
  condominiumActive: record.condominium.active,
})

@Injectable()
export class PrismaMembershipRepository implements MembershipRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async findById(id: string): Promise<Membership | null> {
    const record = await this.dbContext
      .client()
      .memberships.findUnique({ where: { id } })
    return record ? Membership.fromDB(record) : null
  }

  async findByUserAndCondominium(
    userId: string,
    condominiumId: string,
  ): Promise<Membership | null> {
    const record = await this.dbContext.client().memberships.findUnique({
      where: { userId_condominiumId: { userId, condominiumId } },
    })
    return record ? Membership.fromDB(record) : null
  }

  async listActiveByUser(userId: string): Promise<MembershipDetail[]> {
    const records = await this.dbContext.client().memberships.findMany({
      where: { userId, active: true, condominium: { active: true } },
      include: detailInclude,
      orderBy: { condominium: { name: 'asc' } },
    })
    return records.map(toDetail)
  }

  async listByCondominium(condominiumId: string): Promise<MembershipDetail[]> {
    const records = await this.dbContext.client().memberships.findMany({
      where: { condominiumId },
      include: detailInclude,
      orderBy: [{ user: { firstName: 'asc' } }, { user: { lastName: 'asc' } }],
    })
    return records.map(toDetail)
  }

  async insert(membership: Membership): Promise<void> {
    await this.dbContext
      .client()
      .memberships.create({ data: membership.toDB() })
  }

  async update(membership: Membership): Promise<void> {
    const { id, ...data } = membership.toDB()
    await this.dbContext.client().memberships.update({ where: { id }, data })
  }

  async delete(id: string): Promise<void> {
    await this.dbContext.client().memberships.delete({ where: { id } })
  }
}
