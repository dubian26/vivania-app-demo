import { describe, expect, it } from "vitest"

import { tokenFromQr } from "@/lib/desk-qr"

describe("tokenFromQr", () => {
  it("accepts the raw token of the personal QR", () => {
    expect(tokenFromQr(" aaa.bbb.ccc ")).toBe("aaa.bbb.ccc")
  })

  it("accepts the public pass link", () => {
    const url = "https://vivania.app/asistencia/aaa.bbb.ccc?x=1"
    expect(tokenFromQr(url)).toBe("aaa.bbb.ccc")
  })

  it("rejects other codes", () => {
    expect(tokenFromQr("https://example.com")).toBeNull()
    expect(tokenFromQr("hola mundo")).toBeNull()
    expect(tokenFromQr("")).toBeNull()
  })
})
