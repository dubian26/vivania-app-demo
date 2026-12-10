import { CustomError } from '@/base/errors/custom-error'

/** D-026: PDF, JPG or PNG of up to 10 MB. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export const UPLOAD_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const

export type UploadType = keyof typeof UPLOAD_TYPES

/** File received in a multipart request. */
export interface UploadedFile {
  fileName: string
  contentType: string
  data: Buffer
  /** True when it went over MAX_UPLOAD_BYTES and was cut. */
  truncated: boolean
}

const startsWith = (data: Buffer, bytes: number[]) =>
  bytes.every((byte, index) => data[index] === byte)

/** Type read from the first bytes, not from the name or the header. */
const sniff = (data: Buffer): UploadType | null => {
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf'
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  return null
}

const uploadError = (message: string, code: string) =>
  new CustomError(message, 'validation', code)

/** Checks size and real type; returns the type to store. */
export function checkUpload(file: UploadedFile | null): UploadType {
  if (!file || file.data.length === 0) {
    throw uploadError('Adjunta un archivo.', 'Upload.Missing')
  }
  if (file.truncated || file.data.length > MAX_UPLOAD_BYTES) {
    throw uploadError(
      'El archivo supera el máximo de 10 MB.',
      'Upload.TooLarge',
    )
  }
  const type = sniff(file.data)
  if (!type) {
    throw uploadError(
      'Solo se admiten archivos PDF, JPG o PNG.',
      'Upload.InvalidType',
    )
  }
  return type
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
