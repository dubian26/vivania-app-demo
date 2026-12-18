import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ProjectionView } from "@/components/assemblies/projection-view"
import type { AgendaModel } from "@/models/agenda-model"
import type { AssemblyModel } from "@/models/assembly-model"
import type { QuorumModel } from "@/models/desk-model"
import type { VotingModel } from "@/models/presence-model"

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/hooks/use-assembly-live", () => ({
  useAssemblyLive: (initial: QuorumModel) => initial,
}))

const ASSEMBLY = {
  id: "a1",
  type: "ORDINARY",
  status: "IN_PROGRESS",
} as AssemblyModel

const QUORUM: QuorumModel = {
  assemblyId: "a1",
  status: "IN_PROGRESS",
  totalCoefficient: 100,
  presentCoefficient: 60,
  presentPercent: 60,
  requiredPercent: 50,
  reached: true,
  secondCall: false,
  owners: 3,
  attendees: 5,
  units: 7,
  left: 0,
  absent: 0,
  version: "v1",
}

const AGENDA: AgendaModel = {
  assemblyId: "a1",
  editable: false,
  qualifiedMajorityPercent: 70,
  items: [
    {
      id: "i1",
      position: 1,
      title: "Vigilancia",
      description: null,
      vote: null,
      options: [],
      status: "IN_PROGRESS",
      startedAt: null,
      finishedAt: null,
    },
  ],
}

const VOTING: VotingModel = {
  id: "v1",
  itemId: "i1",
  itemPosition: 1,
  itemTitle: "Vigilancia",
  planned: true,
  secret: false,
  proposalId: null,
  question: "¿Qué empresa se contrata?",
  majority: "SIMPLE",
  options: ["Andina", "Norte"],
  basis: "COEFFICIENT",
  openedByName: "Natalia",
  openedAt: "2099-01-01T00:00:00Z",
  closedAt: null,
  voters: 3,
  result: null,
}

const renderView = (votings: VotingModel[]) =>
  render(
    <ProjectionView
      assembly={ASSEMBLY}
      agenda={AGENDA}
      quorum={QUORUM}
      votings={votings}
      verifications={{ current: null, history: [] }}
    />
  )

describe("ProjectionView (F3-11)", () => {
  it("muestra la votación abierta sin totales", () => {
    renderView([VOTING])
    expect(screen.getByText("60 %")).toBeInTheDocument()
    expect(screen.getByText("¿Qué empresa se contrata?")).toBeInTheDocument()
    expect(screen.getByText(/3 personas votaron/)).toBeInTheDocument()
    expect(screen.queryByText(/Resultado/)).toBeNull()
  })

  it("muestra los totales y la opción ganadora al cerrar", () => {
    renderView([
      {
        ...VOTING,
        closedAt: "2099-01-01T00:05:00Z",
        result: {
          yes: 0,
          no: 0,
          abstain: 5,
          options: [35, 20],
          winner: 0,
          noQuorum: false,
          base: 60,
          required: 30,
          requiredPercent: 50,
          voters: 3,
          approved: true,
        },
      },
    ])
    expect(screen.getByText("Resultado · Punto 1")).toBeInTheDocument()
    expect(screen.getByText("35 %")).toBeInTheDocument()
    expect(screen.getByText("Aprobado")).toBeInTheDocument()
  })
})
