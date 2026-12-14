import { describe, expect, it } from "vitest"
import { codeFromRoomQr, verifyUrl } from "@/models/presence-model"

describe("QR de sala", () => {
  it("lleva el código en un enlace que se lee de vuelta", () => {
    const url = verifyUrl("https://vivania.app", "asm-1", "a1b2c3d4e5")
    expect(url).toBe("https://vivania.app/verificar/asm-1?c=a1b2c3d4e5")
    expect(codeFromRoomQr(url, "asm-1")).toBe("a1b2c3d4e5")
  })

  it("rechaza el QR de otra asamblea o un pase personal", () => {
    const url = verifyUrl("https://vivania.app", "asm-1", "a1b2c3d4e5")
    expect(codeFromRoomQr(url, "asm-2")).toBeNull()
    expect(
      codeFromRoomQr("https://vivania.app/asistencia/aaa.bbb", "asm-1")
    ).toBeNull()
    expect(codeFromRoomQr("texto suelto", "asm-1")).toBeNull()
  })
})
