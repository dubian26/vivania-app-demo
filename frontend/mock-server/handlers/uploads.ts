import type { IdResult } from "@/models/id-result"
import type {
  FinalizeUploadResult,
  UploadChunkResult,
  UploadStatusResult,
} from "@/models/upload-model"
import {
  requireCondominiumId,
  requireContext,
  type RequestContext,
} from "../access"
import { Errors } from "../errors"
import { deleteFile, getFile, putFile } from "../files"
import type { MockContext } from "../http"
import type { MockUpload } from "../seed"
import { db } from "../store"
import { validate } from "../validate-fields"

// Mirrors backend application/upload (D-026): files in parts of 1 MB.
// Each part is one request, so demo mode on Vercel also takes 10 MB.

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_CHUNK_BYTES = 2 * 1024 * 1024
const EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"]
const FILE_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
}

const startsWith = (data: Uint8Array, bytes: number[]) =>
  bytes.every((byte, i) => data[i] === byte)

/** Real type from the first bytes, as the backend does. */
export function sniff(data: Uint8Array) {
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return "application/pdf"
  if (startsWith(data, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return "image/png"
  return null
}

export function cleanFileName(name: string, contentType: string) {
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .trim()
    .slice(0, 100)
  return `${base || "archivo"}.${FILE_EXTENSIONS[contentType]}`
}

const folderOf = (upload: MockUpload) =>
  `condominiums/${upload.condominiumId}/uploads/${upload.id}`
const partKey = (upload: MockUpload, start: number) =>
  `${folderOf(upload)}/parts/${start}`

async function scope(ctx: MockContext) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  return { condominiumId, userId: context.user.id }
}

function findUploading(
  condominiumId: string,
  userId: string,
  fileName: string,
  size: number
) {
  return db().uploads.find(
    (u) =>
      u.condominiumId === condominiumId &&
      u.userId === userId &&
      u.fileName === fileName &&
      u.size === size &&
      u.status === "UPLOADING"
  )
}

function readRef(fileName: unknown, size: unknown) {
  const name = String(fileName ?? "").trim()
  const bytes = Number(size)
  const errors: Record<string, string> = {}
  if (!name) errors.fileName = "El nombre del archivo es obligatorio"
  if (!Number.isInteger(bytes) || bytes < 1) {
    errors.size = "El archivo está vacío"
  }
  validate(errors)
  return { fileName: name, size: bytes }
}

async function removeUpload(upload: MockUpload) {
  for (const start of upload.parts) await deleteFile(partKey(upload, start))
  if (upload.storageKey) await deleteFile(upload.storageKey)
  const store = db()
  store.uploads = store.uploads.filter((u) => u.id !== upload.id)
}

/** Joins the parts, checks the real type and stores the file. */
async function assemble(upload: MockUpload) {
  const chunks: Uint8Array[] = []
  for (const start of upload.parts) {
    const part = await getFile(partKey(upload, start))
    if (!part) throw Errors.uploadIncomplete()
    chunks.push(part.data)
  }
  const data = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  if (data.length !== upload.size) throw Errors.uploadIncomplete()
  const contentType = sniff(data)
  if (!contentType) {
    await removeUpload(upload)
    throw Errors.uploadInvalidType()
  }
  const storageKey = `${folderOf(upload)}/file`
  await putFile(storageKey, { data, contentType })
  for (const start of upload.parts) await deleteFile(partKey(upload, start))
  Object.assign(upload, {
    status: "COMPLETED",
    contentType,
    storageKey,
    parts: [],
    updatedAt: new Date().toISOString(),
  })
}

/**
 * Takes a completed upload of the user and marks it used (documents and
 * proxies), as the backend UploadService.take does.
 */
export function takeUpload(context: RequestContext, key: string) {
  const upload = db().uploads.find(
    (u) => u.id === key && u.condominiumId === context.condominiumId
  )
  if (!upload || upload.userId !== context.user.id) {
    throw Errors.uploadNotExists()
  }
  if (upload.status === "USED") throw Errors.uploadNotExists()
  if (upload.status !== "COMPLETED") throw Errors.uploadIncomplete()
  upload.status = "USED"
  const contentType = upload.contentType!
  return {
    storageKey: upload.storageKey!,
    fileName: cleanFileName(upload.fileName, contentType),
    contentType,
    size: upload.size,
  }
}

// ---------------------------------------------------------------------------
// Endpoints

// POST /uploads (multipart: fileName, start, total, type, file)
export async function chunk(ctx: MockContext): Promise<UploadChunkResult> {
  const { condominiumId, userId } = await scope(ctx)
  const form = await ctx.request.formData()
  const part = form.get("file")
  const type = String(form.get("type") ?? "")
  const { fileName, size: total } = readRef(
    form.get("fileName"),
    form.get("total")
  )
  const start = Number(form.get("start"))
  if (!Number.isInteger(start) || start < 0) {
    validate({ start: "El inicio de la parte no es válido" })
  }

  const lower = fileName.toLowerCase()
  if (!EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    throw Errors.uploadInvalidType()
  }
  if (total > MAX_UPLOAD_BYTES) throw Errors.uploadTooLarge(10)
  if (!(part instanceof Blob) || part.size === 0) throw Errors.uploadMissing()
  if (part.size > MAX_CHUNK_BYTES) throw Errors.uploadChunkTooLarge()
  if (start + part.size > total) throw Errors.uploadTooLarge(10)
  const data = new Uint8Array(await part.arrayBuffer())

  let upload = findUploading(condominiumId, userId, fileName, total)
  const isNew = !upload
  if (!upload) {
    if (start !== 0) throw Errors.uploadOutOfOrder(0)
    const now = new Date().toISOString()
    upload = {
      id: crypto.randomUUID(),
      condominiumId,
      userId,
      fileName,
      size: total,
      receivedBytes: 0,
      parts: [],
      status: "UPLOADING",
      contentType: null,
      storageKey: null,
      createdAt: now,
      updatedAt: now,
    }
  }
  if (start > upload.receivedBytes) {
    throw Errors.uploadOutOfOrder(upload.receivedBytes)
  }
  if (start === 0 && !sniff(data)) throw Errors.uploadInvalidType()

  await putFile(partKey(upload, start), {
    data,
    contentType: "application/octet-stream",
  })
  upload.parts = [...upload.parts.filter((p) => p < start), start]
  upload.receivedBytes = start + data.length
  upload.updatedAt = new Date().toISOString()
  if (isNew) db().uploads.push(upload)
  if (upload.receivedBytes >= upload.size) await assemble(upload)

  ctx.status = 200
  const complete = upload.status === "COMPLETED"
  return {
    fileName,
    uploadedBytes: upload.receivedBytes,
    total,
    complete,
    key: complete ? upload.id : null,
    type,
  }
}

// GET /uploads/status?fileName=&size=
export async function status(ctx: MockContext): Promise<UploadStatusResult> {
  const { condominiumId, userId } = await scope(ctx)
  const ref = readRef(ctx.query.get("fileName"), ctx.query.get("size"))
  const upload = findUploading(condominiumId, userId, ref.fileName, ref.size)
  return {
    fileName: ref.fileName,
    uploadedBytes: upload?.receivedBytes ?? 0,
    total: ref.size,
    complete: false,
  }
}

// POST /uploads/finalize { fileName, size }
export async function finalize(
  ctx: MockContext
): Promise<FinalizeUploadResult> {
  const { condominiumId, userId } = await scope(ctx)
  const body = await ctx.body<{ fileName?: string; size?: number }>()
  const ref = readRef(body.fileName, body.size)
  const upload = findUploading(condominiumId, userId, ref.fileName, ref.size)
  if (!upload) throw Errors.uploadNotExists()
  if (upload.receivedBytes < upload.size) throw Errors.uploadIncomplete()
  await assemble(upload)
  ctx.status = 200
  return { fileName: upload.fileName, key: upload.id }
}

// DELETE /uploads?key= | ?fileName=&size=
export async function cancel(ctx: MockContext): Promise<IdResult> {
  const { condominiumId, userId } = await scope(ctx)
  const key = ctx.query.get("key")
  const upload = key
    ? db().uploads.find(
        (u) => u.id === key && u.condominiumId === condominiumId
      )
    : (() => {
        const ref = readRef(ctx.query.get("fileName"), ctx.query.get("size"))
        return findUploading(condominiumId, userId, ref.fileName, ref.size)
      })()
  if (!upload || upload.userId !== userId || upload.status === "USED") {
    throw Errors.uploadNotExists()
  }
  await removeUpload(upload)
  ctx.status = 200
  return { id: upload.id, message: "Carga cancelada." }
}
