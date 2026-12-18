import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ProposalsPanel } from "@/components/assemblies/proposals-panel"
import type { AgendaModel } from "@/models/agenda-model"
import type { VotingModel } from "@/models/presence-model"
import type { ProposalModel } from "@/models/proposal-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  authorizedTo: vi.fn(),
  refresh: vi.fn(),
  openVoting: vi.fn(),
  createProposal: vi.fn(),
  withdrawProposal: vi.fn(),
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
    createProposal: mocks.createProposal,
    withdrawProposal: mocks.withdrawProposal,
  }),
}))

const AGENDA: AgendaModel = {
  assemblyId: "a1",
  editable: false,
  qualifiedMajorityPercent: 70,
  items: [
    {
      id: "i1",
      position: 8,
      title: "Proposiciones y varios",
      description: null,
      vote: null,
      options: [],
      status: "IN_PROGRESS",
      startedAt: "2099-01-01T00:00:00Z",
      finishedAt: null,
    },
  ],
}

const PROPOSAL: ProposalModel = {
  id: "p1",
  number: 1,
  itemId: "i1",
  itemPosition: 8,
  itemTitle: "Proposiciones y varios",
  title: "Instalar cámaras en el parqueadero",
  description: null,
  proposerName: "Bruno, apto 102",
  status: "RECORDED",
  createdByName: "Natalia",
  createdAt: "2099-01-01T00:10:00Z",
  withdrawnAt: null,
  votingIds: [],
}

const renderPanel = (proposals: ProposalModel[], votings: VotingModel[] = []) =>
  renderWithApp(
    <ProposalsPanel
      assemblyId="a1"
      assemblyType="ORDINARY"
      status="IN_PROGRESS"
      agenda={AGENDA}
      votings={votings}
      proposals={proposals}
      quorumReached
    />
  )

describe("ProposalsPanel", () => {
  beforeEach(() => {
    mocks.authorizedTo.mockReturnValue(true)
    mocks.openVoting.mockReset()
    mocks.createProposal.mockReset()
  })

  it("registra una proposición con quien la propuso", async () => {
    const user = userEvent.setup()
    mocks.createProposal.mockResolvedValue({
      id: "p2",
      message: "Proposición 1 registrada.",
    })
    renderPanel([])
    await user.click(
      screen.getByRole("button", { name: /registrar proposición/i })
    )
    await user.type(screen.getByLabelText("Proposición"), "Pintar la fachada")
    await user.type(screen.getByLabelText("Propuesta por"), "Carla, 201")
    await user.click(screen.getByRole("button", { name: "Registrar" }))
    await waitFor(() =>
      expect(mocks.createProposal).toHaveBeenCalledWith("a1", {
        title: "Pintar la fachada",
        description: null,
        proposerName: "Carla, 201",
      })
    )
  })

  it("vota la proposición con la pregunta propuesta, en secreto", async () => {
    const user = userEvent.setup()
    mocks.openVoting.mockResolvedValue({ id: "v1", message: "Abierta" })
    renderPanel([PROPOSAL])
    expect(screen.getByText("De Bruno, apto 102 · Punto 8")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Votar" }))
    expect(screen.getByLabelText("Pregunta")).toHaveValue(
      "¿Aprueba instalar cámaras en el parqueadero?"
    )
    await user.click(screen.getByRole("checkbox", { name: "Votación secreta" }))
    await user.click(screen.getByRole("button", { name: "Abrir votación" }))
    await waitFor(() =>
      expect(mocks.openVoting).toHaveBeenCalledWith("a1", "i1", {
        question: "¿Aprueba instalar cámaras en el parqueadero?",
        majority: "SIMPLE",
        secret: true,
        proposalId: "p1",
      })
    )
  })

  it("marca la retirada y no deja votarla", () => {
    renderPanel([{ ...PROPOSAL, status: "WITHDRAWN" }])
    expect(screen.getByText("Retirada")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Votar" })).toBeNull()
  })
})
