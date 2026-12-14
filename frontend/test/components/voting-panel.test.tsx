import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { VotingPanel } from "@/components/assemblies/voting-panel"
import type { AgendaModel } from "@/models/agenda-model"
import type { VotingModel } from "@/models/presence-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  authorizedTo: vi.fn(),
  refresh: vi.fn(),
  openVoting: vi.fn(),
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ authorizedTo: mocks.authorizedTo, loading: false }),
}))

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ refresh: mocks.refresh }),
}))

vi.mock("@/repositories/assembly-repository", () => ({
  createAssemblyRepo: () => ({ openVoting: mocks.openVoting }),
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
  question: "¿Aprueba el presupuesto?",
  majority: "SIMPLE",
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
  },
}

const renderPanel = (
  votings: VotingModel[],
  type: "ORDINARY" | "EXTRAORDINARY" = "ORDINARY"
) =>
  renderWithApp(
    <VotingPanel
      assemblyId="a1"
      assemblyType={type}
      status="IN_PROGRESS"
      agenda={AGENDA}
      votings={votings}
      quorumReached
    />
  )

describe("VotingPanel", () => {
  beforeEach(() => {
    mocks.authorizedTo.mockReturnValue(true)
    mocks.openVoting.mockReset()
  })

  it("ofrece la pregunta preparada y una nueva", () => {
    renderPanel([])
    expect(screen.getByText("¿Aprueba el presupuesto?")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Abrir votación" }))
      .toBeEnabled()
    expect(screen.getByRole("button", { name: /nueva pregunta/i }))
      .toBeEnabled()
  })

  it("tras votar la preparada solo deja escribir otra", () => {
    renderPanel([HELD])
    expect(screen.queryByRole("button", { name: "Abrir votación" }))
      .toBeNull()
    expect(screen.getByText(/la pregunta preparada ya se votó/i))
      .toBeInTheDocument()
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
})
