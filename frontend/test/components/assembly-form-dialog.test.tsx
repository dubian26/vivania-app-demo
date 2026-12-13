import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AssemblyFormDialog } from "@/components/assemblies/assembly-form-dialog"
import type { AssemblyModel } from "@/models/assembly-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => ({ create: mocks.create, update: mocks.update }),
}))

const DRAFT: AssemblyModel = {
  id: "assembly-1",
  condominiumId: "condo-1",
  type: "ORDINARY",
  modality: "IN_PERSON",
  // 7:00 p. m. in Colombia.
  scheduledAt: "2099-03-16T00:00:00.000Z",
  location: "Salón comunal",
  status: "DRAFT",
  convenedAt: null,
  startedAt: null,
  finishedAt: null,
  agendaLockedAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
}

describe("AssemblyFormDialog", () => {
  beforeEach(() => {
    mocks.create.mockReset()
    mocks.update.mockReset()
  })

  it("crea la asamblea con fecha, hora y lugar", async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    mocks.create.mockResolvedValue({ id: "new", message: "Creada" })
    const { showMessage } = renderWithApp(
      <AssemblyFormDialog open onOpenChange={vi.fn()} onSaved={onSaved} />
    )

    const submit = screen.getByRole("button", { name: /crear asamblea/i })
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText("Fecha"), "2099-03-15")
    await user.type(screen.getByLabelText("Hora"), "19:00")
    await user.type(screen.getByLabelText("Lugar"), "  Salón comunal ")
    await user.click(submit)

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(mocks.create).toHaveBeenCalledWith({
      type: "ORDINARY",
      date: "2099-03-15",
      time: "19:00",
      location: "Salón comunal",
    })
    expect(showMessage).toHaveBeenCalledWith("Creada")
  })

  it("avisa cuando la fecha ya pasó", async () => {
    const user = userEvent.setup()
    renderWithApp(
      <AssemblyFormDialog open onOpenChange={vi.fn()} onSaved={vi.fn()} />
    )

    await user.type(screen.getByLabelText("Fecha"), "2020-01-10")
    await user.type(screen.getByLabelText("Hora"), "10:00")

    expect(screen.getByText(/posteriores a este momento/i)).toBeVisible()
    const submit = screen.getByRole("button", { name: /crear asamblea/i })
    expect(submit).toBeDisabled()
  })

  it("edita un borrador mostrando la hora de Colombia", async () => {
    const user = userEvent.setup()
    mocks.update.mockResolvedValue({ id: DRAFT.id, message: "Actualizada" })
    renderWithApp(
      <AssemblyFormDialog
        open
        assembly={DRAFT}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />
    )

    expect(screen.getByLabelText("Fecha")).toHaveValue("2099-03-15")
    expect(screen.getByLabelText("Hora")).toHaveValue("19:00")
    const save = screen.getByRole("button", { name: /guardar cambios/i })
    expect(save).toBeDisabled()

    const location = screen.getByLabelText("Lugar")
    await user.clear(location)
    await user.type(location, "Terraza")
    await user.click(save)

    await waitFor(() => expect(mocks.update).toHaveBeenCalled())
    expect(mocks.update).toHaveBeenCalledWith({
      id: DRAFT.id,
      type: "ORDINARY",
      date: "2099-03-15",
      time: "19:00",
      location: "Terraza",
    })
  })
})
