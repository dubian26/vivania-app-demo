import { CSV_TYPES, DOCUMENT_TYPES } from '@/base/models/upload'
import { CancelUploadCommand } from '@/application/upload/cancel-upload.command'
import { CancelUploadHandler } from '@/application/upload/cancel-upload.handler'
import { GetUploadStatusQuery } from '@/application/upload/get-upload-status.query'
import { GetUploadStatusHandler } from '@/application/upload/get-upload-status.handler'
import { UploadChunkCommand } from '@/application/upload/upload-chunk.command'
import { UploadChunkHandler } from '@/application/upload/upload-chunk.handler'
import { UploadService } from '@/application/upload/upload.service'
import type { FileStorage, StoredFile } from '@/base/contracts/file-storage'
import type { Upload } from '@/domain/upload/upload'
import type { UploadRepository } from '@/domain/upload/upload-repository'
import { createTestContext } from '../test-context'

const MB = 1024 * 1024

class MemoryStorage {
  files = new Map<string, StoredFile>()
  put = jest.fn((key: string, data: Buffer, contentType: string) => {
    this.files.set(key, { data, contentType })
    return Promise.resolve()
  })
  get = jest.fn((key: string) => Promise.resolve(this.files.get(key) ?? null))
  delete = jest.fn((key: string) => {
    this.files.delete(key)
    return Promise.resolve()
  })
}

class MemoryUploads {
  items = new Map<string, Upload>()
  findUploading = jest.fn(
    (cid: string, userId: string, fileName: string, size: number) =>
      Promise.resolve(
        [...this.items.values()].find(
          (u) =>
            u.condominiumId === cid &&
            u.userId === userId &&
            u.fileName === fileName &&
            u.size === size &&
            u.status === 'UPLOADING',
        ) ?? null,
      ),
  )
  findById = jest.fn((cid: string, id: string) => {
    const upload = this.items.get(id)
    return Promise.resolve(upload?.condominiumId === cid ? upload : null)
  })
  insert = jest.fn((upload: Upload) => {
    this.items.set(upload.id, upload)
    return Promise.resolve()
  })
  update = jest.fn(() => Promise.resolve())
  delete = jest.fn((id: string) => {
    this.items.delete(id)
    return Promise.resolve()
  })
}

/** A PDF of `size` bytes with a recognizable pattern. */
const pdf = (size: number) => {
  const data = Buffer.alloc(size, 7)
  Buffer.from('%PDF-1.7').copy(data)
  return data
}

function setup() {
  const ctx = createTestContext()
  const storage = new MemoryStorage()
  const uploads = new MemoryUploads()
  const files = storage as unknown as FileStorage
  const repo = uploads as unknown as UploadRepository
  const service = new UploadService(ctx.authService, files, repo)
  const chunkHandler = new UploadChunkHandler(
    ctx.validator, ctx.authService, files, repo, service,
  )
  const statusHandler = new GetUploadStatusHandler(
    ctx.validator, ctx.authService, repo,
  )
  const cancelHandler = new CancelUploadHandler(
    ctx.validator, ctx.authService, repo, service,
  )
  const as = <T>(work: () => Promise<T>, userId = 'user-id') =>
    ctx.run(
      {
        condominiumId: 'condo-1',
        userInfo: {
          id: userId,
          email: 'x@x.co',
          firstName: 'X',
          lastName: 'Y',
          roleId: null,
        },
      },
      work,
    )
  const send = (file: Buffer, start: number, size = MB, name = 'acta.pdf') =>
    as(() =>
      chunkHandler.handle(
        new UploadChunkCommand({
          fileName: name,
          start: String(start),
          total: String(file.length),
          type: 'default',
          chunk: { data: file.subarray(start, start + size), truncated: false },
        }),
      ),
    )
  return { storage, uploads, service, statusHandler, cancelHandler, as, send }
}

describe('uploads in parts (D-026)', () => {
  it('joins the parts into one file when the last one arrives', async () => {
    const s = setup()
    const file = pdf(Math.round(2.5 * MB))

    const first = await s.send(file, 0)
    expect(first).toMatchObject({ uploadedBytes: MB, complete: false })
    await s.send(file, MB)
    const last = await s.send(file, 2 * MB)

    expect(last).toMatchObject({ complete: true, uploadedBytes: file.length })
    const upload = s.uploads.items.get(last.key!)!
    expect(upload.status).toBe('COMPLETED')
    const stored = s.storage.files.get(upload.storageKey!)!
    expect(Buffer.compare(stored.data, file)).toBe(0)
    expect(stored.contentType).toBe('application/pdf')
    // Only the joined file is left.
    expect([...s.storage.files.keys()]).toEqual([upload.storageKey])
  })

  it('resumes from the bytes already received', async () => {
    const s = setup()
    const file = pdf(3 * MB)
    await s.send(file, 0)

    const status = await s.as(() =>
      s.statusHandler.handle(
        new GetUploadStatusQuery({ fileName: 'acta.pdf', size: file.length }),
      ),
    )
    expect(status.uploadedBytes).toBe(MB)
    await expect(s.send(file, 2 * MB)).rejects.toMatchObject({
      code: 'Upload.OutOfOrder',
    })
    // Sending the same part again is allowed.
    await s.send(file, 0)
    await s.send(file, MB)
    const last = await s.send(file, 2 * MB)
    expect(last.complete).toBe(true)
  })

  it('rejects other types, big files and other extensions', async () => {
    const s = setup()
    const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), pdf(100)])
    await expect(s.send(zip, 0)).rejects.toMatchObject({
      code: 'Upload.InvalidType',
    })
    await expect(s.send(pdf(100), 0, MB, 'virus.exe')).rejects.toMatchObject(
      { code: 'Upload.InvalidType' },
    )
    await expect(s.send(pdf(11 * MB), 0)).rejects.toMatchObject({
      code: 'Upload.TooLarge',
    })
    expect(s.uploads.items.size).toBe(0)
  })

  it('hands a completed upload once, only to its owner', async () => {
    const s = setup()
    const done = await s.send(pdf(1000), 0)
    const key = done.key!

    await expect(
      s.as(() => s.service.take(key, DOCUMENT_TYPES), 'other-user'),
    ).rejects.toMatchObject({ code: 'Upload.NotExists' })
    const file = await s.as(() => s.service.take(key, DOCUMENT_TYPES))
    expect(file).toMatchObject({
      fileName: 'acta.pdf',
      contentType: 'application/pdf',
      size: 1000,
    })
    await expect(s.as(() => s.service.take(key, DOCUMENT_TYPES))).rejects.toMatchObject({
      code: 'Upload.NotExists',
    })
  })

  it('keeps each kind of file for its use', async () => {
    const s = setup()
    const text = Buffer.from('tipo;numero;coeficiente\nCasa;1;100\n')
    const done = await s.send(text, 0, MB, 'unidades.csv')
    const key = done.key!

    await expect(
      s.as(() => s.service.take(key, DOCUMENT_TYPES)),
    ).rejects.toMatchObject({ code: 'Upload.InvalidType' })
    const read = await s.as(() => s.service.read(key, CSV_TYPES))
    expect(read.data.toString()).toBe(text.toString())
    await s.service.discard(read.upload)
    expect(s.uploads.items.size).toBe(0)
    expect(s.storage.files.size).toBe(0)
  })

  it('cancels an upload and removes its parts', async () => {
    const s = setup()
    const file = pdf(2 * MB)
    await s.send(file, 0)

    await s.as(() =>
      s.cancelHandler.handle(
        new CancelUploadCommand({ fileName: 'acta.pdf', size: file.length }),
      ),
    )
    expect(s.uploads.items.size).toBe(0)
    expect(s.storage.files.size).toBe(0)
  })
})
