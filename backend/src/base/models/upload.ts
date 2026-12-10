/** D-026: PDF, JPG or PNG of up to 10 MB. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/** The FileUpload component sends parts of 1 MB; leave some margin. */
export const MAX_CHUNK_BYTES = 2 * 1024 * 1024

export const UPLOAD_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const

export type UploadType = keyof typeof UPLOAD_TYPES

export const UPLOAD_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']

/** Part of a file received in a multipart request. */
export interface UploadedChunk {
  data: Buffer
  /** True when it went over MAX_CHUNK_BYTES and was cut. */
  truncated: boolean
}

export const hasUploadExtension = (fileName: string) =>
  UPLOAD_EXTENSIONS.some((ext) => fileName.toLowerCase().endsWith(ext))

const startsWith = (data: Buffer, bytes: number[]) =>
  bytes.every((byte, index) => data[index] === byte)

/** Type read from the first bytes, not from the name or the header. */
export const sniffUploadType = (data: Buffer): UploadType | null => {
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf'
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  return null
}

/** Name safe to show and to send in Content-Disposition. */
export const cleanFileName = (name: string, type: UploadType) => {
  const base = name
    .replace(/\.[^.]*$/, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim()
    .slice(0, 100)
  return `${base || 'archivo'}.${UPLOAD_TYPES[type]}`
}
