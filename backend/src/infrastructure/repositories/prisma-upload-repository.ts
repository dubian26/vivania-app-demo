import type { UploadType } from '@/base/models/upload'
import { Injectable } from '@/base/util/injectable'
import { Upload } from '@/domain/upload/upload'
import { UploadRepository } from '@/domain/upload/upload-repository'
import type { Uploads } from '@prisma/client'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'

const toDomain = (row: Uploads) =>
  Upload.fromDB({ ...row, contentType: row.contentType as UploadType | null })

@Injectable()
export class PrismaUploadRepository implements UploadRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async findUploading(
    condominiumId: string,
    userId: string,
    fileName: string,
    size: number,
  ): Promise<Upload | null> {
    const row = await this.dbContext.client().uploads.findFirst({
      where: { condominiumId, userId, fileName, size, status: 'UPLOADING' },
      orderBy: { createdAt: 'desc' },
    })
    return row ? toDomain(row) : null
  }

  async findById(condominiumId: string, id: string): Promise<Upload | null> {
    const row = await this.dbContext.client().uploads.findFirst({
      where: { id, condominiumId },
    })
    return row ? toDomain(row) : null
  }

  async insert(upload: Upload): Promise<void> {
    await this.dbContext.client().uploads.create({ data: upload.toDB() })
  }

  async update(upload: Upload): Promise<void> {
    const { receivedBytes, parts, status, contentType, storageKey } =
      upload.toDB()
    await this.dbContext.client().uploads.update({
      where: { id: upload.id },
      data: { receivedBytes, parts, status, contentType, storageKey },
    })
  }

  async delete(id: string): Promise<void> {
    await this.dbContext.client().uploads.deleteMany({ where: { id } })
  }
}
