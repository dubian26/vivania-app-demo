export interface StoredFile {
  data: Buffer
  contentType: string
}

/**
 * Private file storage (D-026): Vercel Blob in production, local disk in
 * development. Files are read only through the API, which checks the
 * tenant and the permission first.
 */
export abstract class FileStorage {
  abstract put(key: string, data: Buffer, contentType: string): Promise<void>
  abstract get(key: string): Promise<StoredFile | null>
  abstract delete(key: string): Promise<void>
}
