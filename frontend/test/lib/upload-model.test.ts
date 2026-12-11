import { describe, expect, it } from "vitest"
import { formatFileSize, rejectReason } from "@/models/upload-model"

const fileOf = (name: string, size: number) =>
  new File([new Uint8Array(size)], name)
const EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"]

describe("archivos de FileUpload (D-026)", () => {
  it("acepta las extensiones permitidas dentro del límite", () => {
    expect(rejectReason(fileOf("acta.PDF", 10), EXTENSIONS, 10)).toBeNull()
    expect(rejectReason(fileOf("foto.jpeg", 10), EXTENSIONS, 10)).toBeNull()
  })

  it("explica por qué descarta un archivo", () => {
    expect(rejectReason(fileOf("x.zip", 10), EXTENSIONS, 10)).toMatch(
      /x\.zip: solo se admiten/
    )
    expect(rejectReason(fileOf("vacio.pdf", 0), EXTENSIONS, 10)).toMatch(
      /vacío/
    )
    const big = fileOf("grande.pdf", 10 * 1024 * 1024 + 1)
    expect(rejectReason(big, EXTENSIONS, 10)).toMatch(/máximo de 10 MB/)
  })

  it("muestra el tamaño en KB o MB", () => {
    expect(formatFileSize(300)).toBe("1 KB")
    expect(formatFileSize(250 * 1024)).toBe("250 KB")
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2,5 MB")
  })
})
