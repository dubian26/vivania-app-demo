import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { VotingPanel } from "@/components/assemblies/voting-panel"
import { ConductViewProvider } from "@/contexts/conduct-view"
import type { AgendaModel } from "@/models/agenda-model"
import type { VotingModel } from "@/models/presence-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  authorizedTo: vi.fn(),
  refresh: vi.fn(),
  openVoting: vi.fn(),
  finishAgendaItem: vi.fn(),
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ authorizedTo: mocks.authorizedTo, loading: false }),
}))

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ refresh: mocks.refresh }),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => ({
    openVoting: mocks.openVoting,
    finishAgendaItem: mocks.finishAgendaItem,
  }),
}))

const AGENDA: AgendaModel = {
  assemblyId: "a1",
  editable: false,
  qualifiedMajorityPercent: 70,
  items: [
    {
      id: "i1",
      position: 3,
      title: "Presupuesto 2027",
      description: null,
      vote: { question: "¿Aprueba el presupuesto?", majority: "SIMPLE" },
      options: ["YES", "NO", "ABSTAIN"],
      status: "IN_PROGRESS",
      startedAt: "2099-01-01T00:00:00Z",
      finishedAt: null,
    },
  ],
}

const HELD: VotingModel = {
  id: "v1",
  itemId: "i1",
  itemPosition: 3,
  itemTitle: "Presupuesto 2027",
  planned: true,
  secret: false,
  proposalId: null,
  question: "¿Aprueba el presupuesto?",
  majority: "SIMPLE",
  options: [],
  basis: "COEFFICIENT",
  openedByName: "Natalia",
  openedAt: "2099-01-01T00:00:00Z",
  closedAt: "2099-01-01T00:05:00Z",
  voters: 3,
  result: {
    yes: 40,
    no: 10,
    abstain: 5,
    base: 60,
    required: 30,
    requiredPercent: 50,
    voters: 3,
    approved: true,
    options: [],
    winner: null,
    noQuorum: false,
  },
}

const renderPanel = (
  votings: VotingModel[],
  type: "ORDINARY" | "EXTRAORDINARY" = "ORDINARY",
  view: "simple" | "detailed" = "detailed"
) =>
  renderWithApp(
    <ConductViewProvider initial={view}>
      <VotingPanel
        assemblyId="a1"
        assemblyType={type}
        status="IN_PROGRESS"
        agenda={AGENDA}
        votings={votings}
        quorumReached
      />
    </ConductViewProvider>
  )

const OPEN: VotingModel = { ...HELD, closedAt: null, result: null }

describe("VotingPanel", () => {
  beforeEach(() => {
    mocks.authorizedTo.mockReturnValue(true)
    mocks.openVoting.mockReset()
  })

  it("ofrece la pregunta preparada y una nueva", () => {
    renderPanel([])
    expect(screen.getByText("¿Aprueba el presupuesto?")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Abrir votación" })).toBeEnabled()
    expect(
      screen.getByRole("button", { name: /nueva pregunta/i })
    ).toBeEnabled()
  })

  it("tras votar la preparada solo deja escribir otra", () => {
    renderPanel([HELD])
    expect(screen.queryByRole("button", { name: "Abrir votación" })).toBeNull()
    expect(
      screen.getByText(/la pregunta preparada ya se votó/i)
    ).toBeInTheDocument()
  })

  it("abre una pregunta nueva con su mayoría", async () => {
    const user = userEvent.setup()
    mocks.openVoting.mockResolvedValue({ message: "Abierta" })
    const { showMessage } = renderPanel([HELD], "EXTRAORDINARY")
    await user.click(screen.getByRole("button", { name: /nueva pregunta/i }))
    expect(screen.getByText(/art\. 39/)).toBeInTheDocument()
    const submit = screen.getByRole("button", { name: "Abrir votación" })
    expect(submit).toBeDisabled()
    await user.type(
      screen.getByLabelText("Pregunta"),
      "¿Se contrata la auditoría externa?"
    )
    await user.click(submit)
    await waitFor(() =>
      expect(mocks.openVoting).toHaveBeenCalledWith("a1", "i1", {
        question: "¿Se contrata la auditoría externa?",
        majority: "SIMPLE",
      })
    )
    expect(showMessage).toHaveBeenCalledWith("Abierta")
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it("abre una pregunta de opción múltiple (D-034)", async () => {
    const user = userEvent.setup()
    mocks.openVoting.mockResolvedValue({ message: "Abierta" })
    renderPanel([HELD])
    await user.click(screen.getByRole("button", { name: /nueva pregunta/i }))
    await user.type(
      screen.getByRole("textbox", { name: "Pregunta" }),
      "¿Qué empresa hace la obra?"
    )
    await user.click(screen.getByRole("combobox", { name: "Respuestas" }))
    await user.click(
      await screen.findByRole("option", { name: /opción múltiple/i })
    )
    const submit = screen.getByRole("button", { name: "Abrir votación" })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText("Opción 1"), "Obras SAS")
    await user.type(screen.getByLabelText("Opción 2"), "obras sas")
    expect(screen.getByRole("alert")).toHaveTextContent(/no se pueden repetir/)
    await user.clear(screen.getByLabelText("Opción 2"))
    await user.type(screen.getByLabelText("Opción 2"), "Construye Ltda")
    await user.click(submit)
    await waitFor(() =>
      expect(mocks.openVoting).toHaveBeenCalledWith("a1", "i1", {
        question: "¿Qué empresa hace la obra?",
        majority: "SIMPLE",
        options: ["Obras SAS", "Construye Ltda"],
      })
    )
  })

  it("marca la votación cerrada sin quórum (D-035)", () => {
    renderPanel([
      {
        ...HELD,
        result: { ...HELD.result!, approved: false, noQuorum: true },
      },
    ])
    expect(screen.getByText("Sin quórum")).toBeInTheDocument()
  })

  it("termina el punto desde las votaciones", async () => {
    const user = userEvent.setup()
    mocks.finishAgendaItem.mockResolvedValue({ message: "Terminado" })
    renderPanel([HELD])
    await user.click(screen.getByRole("button", { name: /terminar punto/i }))
    await waitFor(() =>
      expect(mocks.finishAgendaItem).toHaveBeenCalledWith("a1", "i1")
    )
  })

  it("con una votación abierta no deja terminar el punto", () => {
    renderPanel([OPEN])
    expect(
      screen.getByRole("button", { name: /terminar punto/i })
    ).toBeDisabled()
  })

  it("la vista simple muestra los totales sin la explicación (D-037)", () => {
    renderPanel([HELD], "ORDINARY", "simple")
    expect(screen.getByText("40 %")).toBeInTheDocument()
    expect(screen.queryByText(/se requería/)).toBeNull()
    expect(screen.queryByText(/la pregunta preparada ya se votó/i)).toBeNull()
  })
})
