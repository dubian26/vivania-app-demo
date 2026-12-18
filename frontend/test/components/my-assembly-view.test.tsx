import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { MyAssemblyView } from "@/components/my-assemblies/my-assembly-view"
import type { MyAssemblyModel } from "@/models/my-assembly-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  grantProxy: vi.fn(),
  revokeProxy: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => ({
    grantProxy: mocks.grantProxy,
    revokeProxy: mocks.revokeProxy,
  }),
}))

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ refresh: mocks.refresh, isPending: false }),
}))

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,AA==") },
}))

const BASE: MyAssemblyModel = {
  id: "assembly-1",
  condominiumName: "Conjunto Los Almendros",
  type: "ORDINARY",
  scheduledAt: "2099-03-16T00:00:00.000Z",
  location: "Salón comunal",
  status: "CONVENED",
  agenda: [
    { position: 1, title: "Verificación del quórum", voted: false },
    { position: 2, title: "Estados financieros", voted: true },
  ],
  documents: [],
  units: [
    { type: "APARTMENT", tower: "Torre 1", number: "101", coefficient: 2.5 },
  ],
  coefficient: 2.5,
  grantedProxy: null,
  heldProxies: [],
  proxiesOpen: true,
  qr: { token: "pass.signature", expiresAt: "2099-03-23T00:00:00.000Z" },
  noQrReason: null,
  minutes: { published: false, inReview: false, role: null, approvedAt: null },
}

describe("MyAssemblyView", () => {
  beforeEach(() => {
    mocks.grantProxy.mockReset()
    mocks.revokeProxy.mockReset()
    mocks.refresh.mockReset()
  })

  it("muestra el QR, las unidades y el orden del día", async () => {
    renderWithApp(<MyAssemblyView data={BASE} />)
    expect(
      await screen.findByAltText(/código qr personal/i)
    ).toBeInTheDocument()
    expect(screen.getByText("Estados financieros")).toBeInTheDocument()
    expect(screen.getAllByText("Se vota")).toHaveLength(1)
    expect(screen.getByText(/torre 1/i)).toBeInTheDocument()
  })

  it("explica por qué no hay QR cuando delegó el voto", () => {
    renderWithApp(
      <MyAssemblyView
        data={{
          ...BASE,
          qr: null,
          noQrReason: "DELEGATED",
          grantedProxy: {
            id: "proxy-1",
            status: "APPROVED",
            origin: "OWNER",
            holderName: "Marta Ruiz",
            holderEmail: "marta@example.com",
          },
        }}
      />
    )
    expect(screen.getByText(/delegaste tu voto/i)).toBeInTheDocument()
    expect(screen.getByText("Marta Ruiz")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /revocar poder/i })
    ).toBeInTheDocument()
  })

  it("otorga un poder desde la vista del propietario", async () => {
    const user = userEvent.setup()
    mocks.grantProxy.mockResolvedValue({ id: "p", message: "Registrado" })
    const { showMessage } = renderWithApp(<MyAssemblyView data={BASE} />)

    await user.click(screen.getByRole("button", { name: /otorgar poder/i }))
    expect(screen.queryByLabelText(/propietario que otorga/i)).toBeNull()
    await user.type(screen.getByLabelText("Nombre completo"), "Marta Ruiz")
    await user.type(screen.getByLabelText("Cédula"), "52123456")
    await user.type(screen.getByLabelText("Correo"), "marta@example.com")
    await user.click(screen.getByRole("button", { name: /^otorgar$/i }))

    await waitFor(() => expect(showMessage).toHaveBeenCalledWith("Registrado"))
    expect(mocks.grantProxy).toHaveBeenCalledWith(
      "assembly-1",
      {
        holderName: "Marta Ruiz",
        holderDocument: "52123456",
        holderEmail: "marta@example.com",
      },
      null
    )
    expect(mocks.refresh).toHaveBeenCalled()
  })
})
