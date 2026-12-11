import {
  cleanFileName,
  hasUploadExtension,
  sniffUploadType,
} from '@/base/models/upload'

const bytes = (values: number[]) =>
  Buffer.concat([Buffer.from(values), Buffer.alloc(8)])

describe('upload helpers (D-026)', () => {
  it('reads the real type from the first bytes', () => {
    expect(sniffUploadType(bytes([0x25, 0x50, 0x44, 0x46]), 'a.pdf')).toBe(
      'application/pdf',
    )
    expect(sniffUploadType(bytes([0xff, 0xd8, 0xff]), 'a.jpg')).toBe('image/jpeg')
    expect(sniffUploadType(bytes([0x89, 0x50, 0x4e, 0x47]), 'a.png')).toBe(
      'image/png',
    )
    expect(sniffUploadType(bytes([0x50, 0x4b, 0x03, 0x04]), 'a.pdf')).toBeNull()
  })

  it('takes a CSV only by name and when it is plain text', () => {
    const text = Buffer.from('tipo;numero\r\nCasa;1\n', 'utf8')
    expect(sniffUploadType(text, 'unidades.CSV')).toBe('text/csv')
    expect(sniffUploadType(text, 'unidades.pdf')).toBeNull()
    // An Excel workbook renamed to .csv is not text.
    expect(sniffUploadType(bytes([0x50, 0x4b, 0x03, 0x04]), 'u.csv')).toBeNull()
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
