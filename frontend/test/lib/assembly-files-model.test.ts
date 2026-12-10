import { describe, expect, it } from "vitest"
import {
  formatFileSize,
  MAX_UPLOAD_BYTES,
  uploadProblem,
} from "@/models/assembly-files-model"

const fileOf = (type: string, size: number) =>
  new File([new Uint8Array(size)], "archivo", { type })

describe("archivos de la asamblea (D-026)", () => {
  it("acepta PDF, JPG y PNG dentro del límite", () => {
    expect(uploadProblem(fileOf("application/pdf", 10))).toBeNull()
    expect(uploadProblem(fileOf("image/jpeg", 10))).toBeNull()
    expect(uploadProblem(fileOf("image/png", 10))).toBeNull()
  })

  it("rechaza otros tipos, archivos grandes o ninguno", () => {
    expect(uploadProblem(null)).toBe("Adjunta un archivo.")
    expect(uploadProblem(fileOf("application/zip", 10))).toMatch(/PDF/)
    const big = fileOf("application/pdf", MAX_UPLOAD_BYTES + 1)
    expect(uploadProblem(big)).toMatch(/supera el máximo/)
  })

  it("muestra el tamaño en KB o MB", () => {
    expect(formatFileSize(300)).toBe("1 KB")
    expect(formatFileSize(250 * 1024)).toBe("250 KB")
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2,5 MB")
  })
})
