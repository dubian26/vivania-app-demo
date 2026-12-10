import type { Upload } from './upload'

export abstract class UploadRepository {
  /** Upload of the user still receiving parts for that name and size. */
  abstract findUploading(
    condominiumId: string,
    userId: string,
    fileName: string,
    size: number,
  ): Promise<Upload | null>
  abstract findById(condominiumId: string, id: string): Promise<Upload | null>
  abstract insert(upload: Upload): Promise<void>
  abstract update(upload: Upload): Promise<void>
  abstract delete(id: string): Promise<void>
}
