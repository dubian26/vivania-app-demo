import { MAX_CHUNK_BYTES, type UploadedChunk } from '@/base/models/upload'
import type { MultipartFile } from '@fastify/multipart'
import type { FastifyRequest } from 'fastify'

export interface MultipartBody {
  fields: Record<string, string>
  file: UploadedChunk | null
}

/**
 * Reads a multipart body with text fields and at most one part of a file
 * (D-026). Text fields must come before the file in the form.
 */
export async function readMultipart(
  req: FastifyRequest,
): Promise<MultipartBody> {
  const fields: Record<string, string> = {}
  let file: UploadedChunk | null = null
  if (!req.isMultipart()) return { fields, file }

  for await (const part of req.parts({
    limits: { fileSize: MAX_CHUNK_BYTES, files: 1, fields: 10 },
  })) {
    if (part.type === 'file') {
      const multipart: MultipartFile = part
      // Over the limit, toBuffer throws: report it as a truncated part.
      let data: Buffer = Buffer.alloc(0)
      let truncated = false
      try {
        data = await multipart.toBuffer()
      } catch {
        truncated = true
      }
      file = { data, truncated: truncated || multipart.file.truncated }
    } else if (typeof part.value === 'string') {
      fields[part.fieldname] = part.value
    }
  }
  return { fields, file }
}
