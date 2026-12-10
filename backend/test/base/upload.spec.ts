import {
  cleanFileName,
  hasUploadExtension,
  sniffUploadType,
} from '@/base/models/upload'

const bytes = (values: number[]) =>
  Buffer.concat([Buffer.from(values), Buffer.alloc(8)])

describe('upload helpers (D-026)', () => {
  it('reads the real type from the first bytes', () => {
    expect(sniffUploadType(bytes([0x25, 0x50, 0x44, 0x46]))).toBe(
      'application/pdf',
    )
    expect(sniffUploadType(bytes([0xff, 0xd8, 0xff]))).toBe('image/jpeg')
    expect(sniffUploadType(bytes([0x89, 0x50, 0x4e, 0x47]))).toBe(
      'image/png',
    )
    expect(sniffUploadType(bytes([0x50, 0x4b, 0x03, 0x04]))).toBeNull()
  })

  it('accepts only the allowed extensions', () => {
    expect(hasUploadExtension('Acta.PDF')).toBe(true)
    expect(hasUploadExtension('foto.jpeg')).toBe(true)
    expect(hasUploadExtension('virus.exe')).toBe(false)
  })

  it('keeps letters and uses the extension of the real type', () => {
    expect(
      cleanFileName('Estados <financieros> 2026.exe', 'application/pdf'),
    ).toBe('Estados financieros 2026.pdf')
    expect(cleanFileName('???', 'image/png')).toBe('archivo.png')
  })
})
