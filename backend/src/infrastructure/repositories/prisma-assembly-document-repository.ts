import { Injectable } from '@/base/util/injectable'
import type { AssemblyDocument } from '@/domain/assembly/assembly-document'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'

@Injectable()
export class PrismaAssemblyDocumentRepository implements AssemblyDocumentRepository {
  constructor(private readonly dbContext: PrismaDbContext) {}

  listByAssembly(assemblyId: string): Promise<AssemblyDocument[]> {
    return this.dbContext.client().assemblyDocuments.findMany({
      where: { assemblyId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
  }

  findById(assemblyId: string, id: string): Promise<AssemblyDocument | null> {
    return this.dbContext.client().assemblyDocuments.findFirst({
      where: { id, assemblyId },
    })
  }

  async insert(document: AssemblyDocument): Promise<void> {
    await this.dbContext.client().assemblyDocuments.create({ data: document })
  }

  async delete(assemblyId: string, id: string): Promise<void> {
    await this.dbContext.client().assemblyDocuments.deleteMany({
      where: { id, assemblyId },
    })
  }
}
