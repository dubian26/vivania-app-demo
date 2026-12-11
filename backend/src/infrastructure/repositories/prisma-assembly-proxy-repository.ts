import { Injectable } from '@/base/util/injectable'
import { AssemblyProxy } from '@/domain/assembly/assembly-proxy'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import type { AssemblyProxies } from '@prisma/client'

const toDomain = (record: AssemblyProxies) =>
  AssemblyProxy.fromDB({
    id: record.id,
    assemblyId: record.assemblyId,
    grantorUserId: record.grantorUserId,
    grantorName: record.grantorName,
    holder: {
      userId: record.holderUserId,
      name: record.holderName,
      document: record.holderDocument,
      email: record.holderEmail,
    },
    status: record.status,
    origin: record.origin,
    file:
      record.documentKey && record.documentName && record.documentContentType
        ? {
            key: record.documentKey,
            name: record.documentName,
            contentType: record.documentContentType,
          }
        : null,
    reviewedBy: record.reviewedBy,
    reviewedAt: record.reviewedAt,
    rejectReason: record.rejectReason,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  })

const toRecord = (proxy: AssemblyProxy) => {
  const { holder, file, ...props } = proxy.toDB()
  return {
    ...props,
    holderUserId: holder.userId,
    holderName: holder.name,
    holderDocument: holder.document,
    holderEmail: holder.email,
    documentKey: file?.key ?? null,
    documentName: file?.name ?? null,
    documentContentType: file?.contentType ?? null,
  }
}

@Injectable()
export class PrismaAssemblyProxyRepository implements AssemblyProxyRepository {
  constructor(private readonly dbContext: PrismaDbContext) {}

  async listByAssembly(assemblyId: string): Promise<AssemblyProxy[]> {
    const records = await this.dbContext.client().assemblyProxies.findMany({
      where: { assemblyId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    })
    return records.map(toDomain)
  }

  async listAssemblyIdsOfHolder(
    userId: string,
    email: string,
  ): Promise<string[]> {
    const records = await this.dbContext.client().assemblyProxies.findMany({
      where: {
        status: { in: ['PENDING', 'APPROVED'] },
        OR: [{ holderUserId: userId }, { holderEmail: email.toLowerCase() }],
      },
      select: { assemblyId: true },
      distinct: ['assemblyId'],
    })
    return records.map((record) => record.assemblyId)
  }

  async findById(
    assemblyId: string,
    id: string,
  ): Promise<AssemblyProxy | null> {
    const record = await this.dbContext.client().assemblyProxies.findFirst({
      where: { id, assemblyId },
    })
    return record ? toDomain(record) : null
  }

  async insert(proxy: AssemblyProxy): Promise<void> {
    await this.dbContext.client().assemblyProxies.create({
      data: toRecord(proxy),
    })
  }

  async update(proxy: AssemblyProxy): Promise<void> {
    const record = toRecord(proxy)
    await this.dbContext.client().assemblyProxies.update({
      where: { id: record.id, assemblyId: record.assemblyId },
      data: {
        status: record.status,
        reviewedBy: record.reviewedBy,
        reviewedAt: record.reviewedAt,
        rejectReason: record.rejectReason,
        updatedAt: record.updatedAt,
      },
    })
  }
}
