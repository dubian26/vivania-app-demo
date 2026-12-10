import { checkUpload, cleanFileName } from '@/base/models/upload'

const file = (bytes: number[], size = bytes.length) => ({
  fileName: 'doc.pdf',
  contentType: 'application/pdf',
  data: Buffer.concat([Buffer.from(bytes), Buffer.alloc(size - bytes.length)]),
  truncated: false,
})

describe('checkUpload', () => {
  it('reads the real type from the first bytes', () => {
    expect(checkUpload(file([0x25, 0x50, 0x44, 0x46], 10))).toBe(
      'application/pdf',
    )
    expect(checkUpload(file([0xff, 0xd8, 0xff], 10))).toBe('image/jpeg')
    expect(checkUpload(file([0x89, 0x50, 0x4e, 0x47], 10))).toBe('image/png')
  })

  it('rejects other types even with a PDF name', () => {
    expect(() => checkUpload(file([0x50, 0x4b, 0x03, 0x04], 10))).toThrow(
      expect.objectContaining({ code: 'Upload.InvalidType' }),
    )
  })

  it('rejects a missing or truncated file', () => {
    expect(() => checkUpload(null)).toThrow(
      expect.objectContaining({ code: 'Upload.Missing' }),
    )
    expect(() =>
      checkUpload({ ...file([0x25, 0x50, 0x44, 0x46]), truncated: true }),
    ).toThrow(expect.objectContaining({ code: 'Upload.TooLarge' }))
  })
})

describe('cleanFileName', () => {
  it('keeps letters and uses the extension of the real type', () => {
    expect(
      cleanFileName('Estados <financieros> 2026.exe', 'application/pdf'),
    ).toBe('Estados financieros 2026.pdf')
    expect(cleanFileName('???', 'image/png')).toBe('archivo.png')
  })
})
