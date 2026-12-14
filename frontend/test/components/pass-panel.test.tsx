import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PassPanel } from "@/components/presence/pass-panel"
import { savedPass } from "@/lib/device-key"
import type { PassModel } from "@/models/presence-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  getPass: vi.fn(),
  leaveByPass: vi.fn(),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => ({
    getPass: mocks.getPass,
    leaveByPass: mocks.leaveByPass,
  }),
}))

const PASS: PassModel = {
  assemblyId: "assembly-1",
  type: "ORDINARY",
  scheduledAt: "2099-06-15T00:00:00.000Z",
  location: "Salón comunal",
  status: "IN_PROGRESS",
  fullName: "Natalia Ortiz",
  state: "PRESENT",
  device: "THIS",
  verification: null,
  canLeave: true,
  voting: null,
}

describe("PassPanel", () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.getPass.mockReset()
    mocks.leaveByPass.mockReset()
  })

  it("pide confirmar cuando hay una verificación abierta", async () => {
    mocks.getPass.mockResolvedValue({
      ...PASS,
      verification: {
        id: "v1",
        number: 2,
        closesAt: "2099-06-15T00:02:00.000Z",
        confirmed: false,
      },
    })
    renderWithApp(<PassPanel token="token-de-prueba" />)
    expect(await screen.findByText("Presente")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /confirmar presencia/i })
    ).toBeInTheDocument()
    expect(screen.getByText(/verificación de presencia 2/i))
      .toBeInTheDocument()
    // The same key goes on every call, and the pass is kept for the
    // link of the room QR.
    const [input] = mocks.getPass.mock.calls[0]
    expect(input.token).toBe("token-de-prueba")
    expect(input.deviceKey).toMatch(/^[0-9a-f]{48}$/)
    await waitFor(() =>
      expect(savedPass("assembly-1")?.token).toBe("token-de-prueba")
    )
  })

  it("avisa si el pase está activo en otro celular", async () => {
    mocks.getPass.mockResolvedValue({
      ...PASS,
      device: "OTHER",
      canLeave: false,
    })
    renderWithApp(<PassPanel token="token-de-prueba" />)
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /activo en otro celular/i
    )
    expect(screen.queryByRole("button", { name: /me retiro/i })).toBeNull()
  })

  it("registra la salida desde el pase", async () => {
    const user = userEvent.setup()
    mocks.getPass.mockResolvedValue(PASS)
    mocks.leaveByPass.mockResolvedValue({ id: "a", message: "Salida" })
    const { showMessage } = renderWithApp(<PassPanel token="token-de-prueba" />)
    await user.click(await screen.findByRole("button", { name: /me retiro/i }))
    const buttons = await screen.findAllByRole("button", { name: /me retiro/i })
    await user.click(buttons[buttons.length - 1])
    await waitFor(() => expect(showMessage).toHaveBeenCalledWith("Salida"))
  })
})
