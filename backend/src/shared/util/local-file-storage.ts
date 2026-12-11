import { type StoredFile, FileStorage } from '@/base/contracts/file-storage'
import { Injectable } from '@/base/util/injectable'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

/** Development storage: files under FILE_STORAGE_DIR (./storage). */
@Injectable()
export class LocalFileStorage implements FileStorage {
  private readonly root = resolve(process.env.FILE_STORAGE_DIR ?? 'storage')

  private pathOf(key: string) {
    const path = resolve(join(this.root, key))
    if (!path.startsWith(this.root)) throw new Error('Ruta de archivo inválida')
    return path
  }

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    const path = this.pathOf(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, data)
    await writeFile(`${path}.type`, contentType)
  }

  async get(key: string): Promise<StoredFile | null> {
    const path = this.pathOf(key)
    try {
      const [data, contentType] = await Promise.all([
        readFile(path),
        readFile(`${path}.type`, 'utf8'),
      ])
      return { data, contentType }
    } catch {
      return null
    }
  }

  async delete(key: string): Promise<void> {
    const path = this.pathOf(key)
    await rm(path, { force: true })
    await rm(`${path}.type`, { force: true })
  }
}
