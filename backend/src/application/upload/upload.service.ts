import { FileStorage } from '@/base/contracts/file-storage'
import {
  cleanFileName,
  sniffUploadType,
  type UploadType,
} from '@/base/models/upload'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import type { Upload } from '@/domain/upload/upload'
import { UploadError } from '@/domain/upload/upload-error'
import { UploadRepository } from '@/domain/upload/upload-repository'

/** File ready to be referenced by a document or a proxy. */
export interface UploadedFile {
  storageKey: string
  fileName: string
  contentType: UploadType
  size: number
}

/** D-026: joins the parts of an upload and hands the file to its owner. */
@Injectable()
export class UploadService {
  constructor(
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly uploadRepository: UploadRepository,
  ) { }

  /**
   * Joins the parts in order, checks the real type and stores the file.
   * A file of another type is discarded.
   */
  async assemble(upload: Upload): Promise<void> {
    if (!upload.isReceived) throw UploadError.Incomplete()
    const parts: Buffer[] = []
    for (const start of upload.parts) {
      const stored = await this.fileStorage.get(upload.partKey(start))
      if (!stored) throw UploadError.Incomplete()
      parts.push(stored.data)
    }
    const data = Buffer.concat(parts)
    if (data.length !== upload.size) throw UploadError.Incomplete()

    const type = sniffUploadType(data, upload.fileName)
    if (!type) {
      await this.discard(upload)
      throw UploadError.InvalidType()
    }
    await this.fileStorage.put(upload.fileKey, data, type)
    await this.deleteParts(upload)
    upload.complete(type)
    await this.uploadRepository.update(upload)
  }

  /**
   * Takes a completed upload of the current user in the active
   * condominium and marks it used, so it is referenced only once.
   */
  async take(key: string, types: UploadType[]): Promise<UploadedFile> {
    const upload = await this.findCompleted(key, types)
    upload.use()
    await this.uploadRepository.update(upload)
    const contentType = upload.contentType!
    return {
      storageKey: upload.storageKey!,
      fileName: cleanFileName(upload.fileName, contentType),
      contentType,
      size: upload.size,
    }
  }

  /**
   * Reads a completed upload of the current user without using it, for
   * files that are processed and not kept (e.g. the units CSV). Call
   * `discard` once the work is done.
   */
  async read(key: string, types: UploadType[]) {
    const upload = await this.findCompleted(key, types)
    const stored = await this.fileStorage.get(upload.storageKey!)
    if (!stored) throw UploadError.NotExists()
    return { upload, data: stored.data }
  }

  private async findCompleted(key: string, types: UploadType[]) {
    const condominiumId = this.authService.requireCondominiumId()
    const upload = await this.uploadRepository.findById(condominiumId, key)
    const userId = this.authService.currentUser().id
    if (!upload || upload.userId !== userId || upload.status === 'USED') {
      throw UploadError.NotExists()
    }
    if (upload.status !== 'COMPLETED') throw UploadError.Incomplete()
    if (!types.includes(upload.contentType!)) throw UploadError.InvalidType()
    return upload
  }

  /** Removes an upload that will not be used, with its parts or file. */
  async discard(upload: Upload): Promise<void> {
    await this.deleteParts(upload)
    if (upload.storageKey) await this.fileStorage.delete(upload.storageKey)
    await this.uploadRepository.delete(upload.id)
  }

  private async deleteParts(upload: Upload) {
    for (const start of upload.parts) {
      await this.fileStorage.delete(upload.partKey(start))
    }
  }
}
