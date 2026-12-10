import type { FileResult } from '@/application/assembly/file-result'
import type { FastifyReply } from 'fastify'

/** Sends a stored file inline, with a safe name (RFC 6266), D-026. */
export function sendFile(reply: FastifyReply, file: FileResult) {
  const ascii = file.fileName.normalize('NFD').replace(/[^\x20-\x7e]/g, '')
  reply
    .header('content-type', file.contentType)
    .header(
      'content-disposition',
      `inline; filename="${ascii.replace(/"/g, '')}"; ` +
        `filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    )
    .header('cache-control', 'private, no-store')
    .header('x-content-type-options', 'nosniff')
  return file.data
}
