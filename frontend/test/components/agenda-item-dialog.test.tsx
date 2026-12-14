import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AgendaItemDialog } from "@/components/assemblies/agenda-item-dialog"
import type { AgendaItemModel } from "@/models/agenda-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  createAgendaItem: vi.fn(),
  updateAgendaItem: vi.fn(),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => mocks,
}))

const VOTED: AgendaItemModel = {
  id: "item-1",
  position: 2,
  title: "Reforma del reglamento",
  description: null,
  vote: { question: "¿Aprueba la reforma?", majority: "QUALIFIED" },
  options: ["YES", "NO", "ABSTAIN"],
  status: "PENDING",
  startedAt: null,
  finishedAt: null,
}

const voteBox = () =>
  screen.getByRole("checkbox", { name: "Se somete a votación" })

describe("AgendaItemDialog", () => {
  beforeEach(() => {
    mocks.createAgendaItem.mockReset()
    mocks.updateAgendaItem.mockReset()
  })

  it("agrega un punto sin votación", async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    mocks.createAgendaItem.mockResolvedValue({ id: "n", message: "Agregado" })
    const { showMessage } = renderWithApp(
      <AgendaItemDialog
        open
        assemblyId="asm-1"
        qualifiedPercent={70}
        onOpenChange={vi.fn()}
        onSaved={onSaved}
      />
    )

    await user.type(screen.getByLabelText("Título"), " Informe de gestión ")
    await user.click(screen.getByRole("button", { name: /agregar punto/i }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(mocks.createAgendaItem).toHaveBeenCalledWith("asm-1", {
      title: "Informe de gestión",
      description: null,
      vote: null,
    })
    expect(showMessage).toHaveBeenCalledWith("Agregado")
  })

  it("pide la pregunta cuando el punto se vota", async () => {
    const user = userEvent.setup()
    renderWithApp(
      <AgendaItemDialog
        open
        assemblyId="asm-1"
        qualifiedPercent={70}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />
    )

    await user.type(screen.getByLabelText("Título"), "Presupuesto")
    await user.click(voteBox())
    const submit = screen.getByRole("button", { name: /agregar punto/i })
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText("Pregunta"), "¿Aprueba?")
    expect(submit).toBeEnabled()
    expect(
      screen.getByRole("combobox", { name: "Respuestas" })
    ).toHaveTextContent("Sí, No o Abstención")
  })

  it("edita un punto votado con la mayoría del reglamento", async () => {
    const user = userEvent.setup()
    mocks.updateAgendaItem.mockResolvedValue({ id: "item-1", message: "Ok" })
    renderWithApp(
      <AgendaItemDialog
        open
        assemblyId="asm-1"
        qualifiedPercent={75}
        item={VOTED}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />
    )

    expect(screen.getByLabelText("Pregunta")).toHaveValue(
      "¿Aprueba la reforma?"
    )
    expect(screen.getByText("Mayoría calificada (75%)")).toBeVisible()
    await user.click(voteBox())
    await user.click(screen.getByRole("button", { name: /guardar cambios/i }))

    const expected = {
      title: "Reforma del reglamento",
      description: null,
      vote: null,
    }
    await waitFor(() =>
      expect(mocks.updateAgendaItem).toHaveBeenCalledWith(
        "asm-1",
        "item-1",
        expected
      )
    )
  })
})
