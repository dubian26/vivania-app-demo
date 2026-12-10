import { type StoredFile, FileStorage } from '@/base/contracts/file-storage'
import { Injectable } from '@/base/util/injectable'
import { del, get, put } from '@vercel/blob'

/**
 * Private Vercel Blob store (BLOB_READ_WRITE_TOKEN). Blobs are not public:
 * the API reads them with the SDK and serves them after its own checks.
 */
@Injectable()
export class VercelBlobStorage implements FileStorage {
  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    await put(key, data, {
      access: 'private',
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    })
  }

  async get(key: string): Promise<StoredFile | null> {
    const result = await get(key, { access: 'private' })
    if (!result || result.statusCode !== 200) return null
    const data = Buffer.from(await new Response(result.stream).arrayBuffer())
    return { data, contentType: result.blob.contentType }
  }

  async delete(key: string): Promise<void> {
    await del(key)
  }
}
