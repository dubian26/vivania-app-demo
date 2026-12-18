import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import {
  rejectionReason,
  resultText,
} from "@/components/assemblies/voting-panel"
import { VoteCard } from "@/components/presence/vote-card"
import type { PassVotingModel, VotingModel } from "@/models/presence-model"

const VOTING: PassVotingModel = {
  id: "v1",
  itemPosition: 3,
  itemTitle: "Presupuesto 2027",
  question: "¿Aprueba el presupuesto?",
  majority: "SIMPLE",
  options: [],
  secret: false,
  choice: null,
  option: null,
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
    await waitFor(() =>
      expect(onVote).toHaveBeenCalledWith({ choice: "NO", option: null })
    )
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

  it("en votación secreta solo dice que el voto quedó registrado", () => {
    render(
      <VoteCard
        voting={{ ...VOTING, secret: true, cannotVote: "ALREADY_VOTED" }}
        saving={false}
        onVote={vi.fn()}
      />
    )
    expect(
      screen.getByText("Tu voto secreto quedó registrado.")
    ).toBeInTheDocument()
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
    expect(
      screen.getByText(/primero confirma tu presencia/i)
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sí" })).toBeNull()
  })
})

describe("VoteCard de opción múltiple (D-034)", () => {
  const multiple: PassVotingModel = {
    ...VOTING,
    question: "¿Qué empresa de vigilancia se contrata?",
    options: ["Seguridad Andina", "Vigías del Norte"],
  }

  it("ofrece cada opción y la abstención", async () => {
    const user = userEvent.setup()
    const onVote = vi.fn().mockResolvedValue(true)
    render(<VoteCard voting={multiple} saving={false} onVote={onVote} />)
    expect(screen.getByText(/elige una opción/i)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sí" })).toBeNull()
    expect(
      screen.getByRole("button", { name: "Abstención" })
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Vigías del Norte" }))
    expect(screen.getByText("¿Votar «Vigías del Norte»?")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Votar" }))
    await waitFor(() =>
      expect(onVote).toHaveBeenCalledWith({ choice: "OPTION", option: 1 })
    )
  })

  it("muestra la opción votada", () => {
    render(
      <VoteCard
        voting={{
          ...multiple,
          choice: "OPTION",
          option: 0,
          cannotVote: "ALREADY_VOTED",
        }}
        saving={false}
        onVote={vi.fn()}
      />
    )
    expect(screen.getByText("Votaste: Seguridad Andina")).toBeInTheDocument()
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
      secret: false,
      proposalId: null,
      question: "¿Aprueba?",
      majority: "SIMPLE",
      options: [],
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
        options: [],
        winner: null,
        noQuorum: false,
      },
    }
    expect(resultText(voting)).toBe(
      "Sí 40,5 % · No 10 % · Abstención 5 %; se requería más de 30 % " +
        "(mitad de 60 % presente). 3 personas votaron."
    )
  })

  it("muestra cada opción, la ganadora y la falta de quórum", () => {
    const base: VotingModel = {
      id: "v2",
      itemId: "i1",
      itemPosition: 4,
      itemTitle: "Vigilancia",
      planned: true,
      secret: false,
      proposalId: null,
      question: "¿Qué empresa?",
      majority: "SIMPLE",
      options: ["A", "B"],
      basis: "COEFFICIENT",
      openedByName: "Natalia",
      openedAt: "2099-01-01T00:00:00Z",
      closedAt: "2099-01-01T00:05:00Z",
      voters: 2,
      result: {
        yes: 0,
        no: 0,
        abstain: 0,
        options: [40, 20],
        winner: 0,
        noQuorum: false,
        base: 60,
        required: 30,
        requiredPercent: 50,
        voters: 2,
        approved: true,
      },
    }
    expect(resultText(base)).toBe(
      "A 40 % · B 20 % · Abstención 0 %; se requería más de 30 % " +
        "(mitad de 60 % presente). 2 personas votaron. Ganó «A»."
    )
    const noQuorum = {
      ...base,
      result: {
        ...base.result!,
        winner: null,
        approved: false,
        noQuorum: true,
      },
    }
    expect(resultText(noQuorum)).toMatch(/sin quórum: no tiene efecto/)
  })
})

describe("rejectionReason", () => {
  const qualified: VotingModel = {
    id: "v3",
    itemId: "i7",
    itemPosition: 7,
    itemTitle: "Reforma",
    planned: true,
    secret: false,
    proposalId: null,
    question: "¿Aprueba la reforma?",
    majority: "QUALIFIED",
    options: [],
    basis: "COEFFICIENT",
    openedByName: "Natalia",
    openedAt: "2099-01-01T00:00:00Z",
    closedAt: "2099-01-01T00:05:00Z",
    voters: 9,
    result: {
      yes: 65.5,
      no: 10,
      abstain: 0,
      options: [],
      winner: null,
      noQuorum: false,
      base: 75.5,
      required: 70,
      requiredPercent: 70,
      voters: 9,
      approved: false,
    },
  }

  it("explica la mayoría calificada que faltó", () => {
    expect(rejectionReason(qualified)).toBe("«Sí» necesitaba al menos 70 %.")
  })

  it("explica la mayoría simple y calla si se aprobó", () => {
    const simple: VotingModel = {
      ...qualified,
      majority: "SIMPLE",
      result: { ...qualified.result!, yes: 30, required: 37.75 },
    }
    expect(rejectionReason(simple)).toBe("«Sí» necesitaba más de 37,75 %.")
    const approved = {
      ...qualified,
      result: { ...qualified.result!, approved: true },
    }
    expect(rejectionReason(approved)).toBeNull()
  })

  it("lo dice de la respuesta ganadora cuando ninguna gana", () => {
    const options: VotingModel = {
      ...qualified,
      majority: "SIMPLE",
      options: ["A", "B"],
      result: {
        ...qualified.result!,
        options: [25, 20],
        required: 30,
      },
    }
    expect(rejectionReason(options)).toBe(
      "La respuesta ganadora necesitaba más de 30 %."
    )
  })
})
