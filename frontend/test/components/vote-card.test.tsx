import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { resultText } from "@/components/assemblies/voting-panel"
import { VoteCard } from "@/components/presence/vote-card"
import type { PassVotingModel, VotingModel } from "@/models/presence-model"

const VOTING: PassVotingModel = {
  id: "v1",
  itemPosition: 3,
  itemTitle: "Presupuesto 2027",
  question: "¿Aprueba el presupuesto?",
  majority: "SIMPLE",
  choice: null,
  cannotVote: null,
}

describe("VoteCard", () => {
  it("pide confirmar antes de enviar el voto", async () => {
    const user = userEvent.setup()
    const onVote = vi.fn().mockResolvedValue(true)
    render(<VoteCard voting={VOTING} saving={false} onVote={onVote} />)
    expect(screen.getByText("Votación · Punto 3")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "No" }))
    expect(screen.getByText("¿Votar «No»?")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Votar" }))
    await waitFor(() => expect(onVote).toHaveBeenCalledWith("NO"))
  })

  it("muestra el voto ya emitido sin botones", () => {
    render(
      <VoteCard
        voting={{ ...VOTING, choice: "YES", cannotVote: "ALREADY_VOTED" }}
        saving={false}
        onVote={vi.fn()}
      />
    )
    expect(screen.getByText("Votaste: Sí")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sí" })).toBeNull()
  })

  it("explica por qué aún no puede votar", () => {
    render(
      <VoteCard
        voting={{ ...VOTING, cannotVote: "CONFIRM_FIRST" }}
        saving={false}
        onVote={vi.fn()}
      />
    )
    expect(screen.getByText(/primero confirma tu presencia/i))
      .toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sí" })).toBeNull()
  })
})

describe("resultText", () => {
  it("resume los totales contra la mayoría", () => {
    const voting: VotingModel = {
      id: "v1",
      itemId: "i1",
      itemPosition: 3,
      itemTitle: "Presupuesto",
      planned: true,
      question: "¿Aprueba?",
      majority: "SIMPLE",
      basis: "COEFFICIENT",
      openedByName: "Natalia",
      openedAt: "2099-01-01T00:00:00Z",
      closedAt: "2099-01-01T00:05:00Z",
      voters: 3,
      result: {
        yes: 40.5,
        no: 10,
        abstain: 5,
        base: 60,
        required: 30,
        requiredPercent: 50,
        voters: 3,
        approved: true,
      },
    }
    expect(resultText(voting)).toBe(
      "Sí 40,5 % · No 10 % · Abstención 5 %; se requería más de 30 % " +
        "(mitad de 60 % presente). 3 personas votaron."
    )
  })
})
