import { MAX_UPLOAD_BYTES, type UploadedFile } from '@/base/models/upload'
import type { MultipartFile } from '@fastify/multipart'
import type { FastifyRequest } from 'fastify'

export interface UploadRequest {
  fields: Record<string, string>
  file: UploadedFile | null
}

/**
 * Reads a multipart body with text fields and at most one file. Text
 * fields must come before the file in the form.
 */
export async function readUpload(req: FastifyRequest): Promise<UploadRequest> {
  const fields: Record<string, string> = {}
  let file: UploadedFile | null = null
  if (!req.isMultipart()) return { fields, file }

  for await (const part of req.parts({
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 20 },
  })) {
    if (part.type === 'file') {
      const multipart: MultipartFile = part
      // Over the limit, toBuffer throws: report it as a truncated file.
      let data: Buffer = Buffer.alloc(0)
      let truncated = false
      try {
        data = await multipart.toBuffer()
      } catch {
        truncated = true
      }
      file = {
        fileName: multipart.filename,
        contentType: multipart.mimetype,
        data,
        truncated: truncated || multipart.file.truncated,
      }
    } else if (typeof part.value === 'string') {
      fields[part.fieldname] = part.value
    }
  }
  return { fields, file }
}
