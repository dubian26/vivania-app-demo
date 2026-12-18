import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { RulesForm } from "@/components/rules/rules-form"
import type { CondominiumRulesModel } from "@/models/condominium-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  authorizedTo: vi.fn(),
  refresh: vi.fn(),
  updateRules: vi.fn(),
}))

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ authorizedTo: mocks.authorizedTo, loading: false }),
}))

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ refresh: mocks.refresh }),
}))

vi.mock("@/repositories/condominium-repository", () => ({
  createCondominiumRepo: () => ({ updateRules: mocks.updateRules }),
}))

const LAW_DEFAULTS: CondominiumRulesModel = {
  quorumPercent: 50,
  qualifiedMajorityPercent: 70,
  maxProxiesPerPerson: null,
  votingBasis: "COEFFICIENT",
  delinquentCanVote: true,
  ordinaryNoticeDays: 15,
  extraordinaryNoticeDays: 15,
  saturdayIsBusinessDay: true,
}

const renderForm = () =>
  renderWithApp(
    <RulesForm rules={LAW_DEFAULTS} condominiumName="Los Almendros" />
  )

const saveButton = () =>
  screen.getByRole("button", { name: /guardar reglamento/i })

describe("RulesForm", () => {
  beforeEach(() => {
    mocks.authorizedTo.mockReturnValue(true)
  })

  it("muestra los valores actuales y no guarda sin cambios", () => {
    renderForm()

    expect(screen.getByLabelText(/quórum para deliberar/i)).toHaveValue("50")
    expect(screen.getByLabelText(/mayoría calificada/i)).toHaveValue("70")
    expect(
      screen.getByRole("radio", { name: /por coeficiente/i })
    ).toBeChecked()
    expect(saveButton()).toBeDisabled()
  })

  it("valida el quórum y la mayoría calificada (art. 45 y 46)", async () => {
    const user = userEvent.setup()
    renderForm()

    const quorum = screen.getByLabelText(/quórum para deliberar/i)
    await user.clear(quorum)
    await user.type(quorum, "120")
    expect(quorum).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/entre 1 y 100/i)).toBeInTheDocument()

    const majority = screen.getByLabelText(/mayoría calificada/i)
    await user.clear(majority)
    await user.type(majority, "50")
    expect(screen.getByText(/mayor a 50%/i)).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
  })

  it("advierte al restringir el voto de los morosos", async () => {
    const user = userEvent.setup()
    renderForm()

    expect(screen.queryByRole("note")).not.toBeInTheDocument()
    await user.click(
      screen.getByRole("checkbox", { name: /en mora pueden votar/i })
    )

    expect(screen.getByRole("note")).toHaveTextContent(/impugnación/i)
  })

  it("guarda el reglamento con coma decimal y límite de poderes", async () => {
    const user = userEvent.setup()
    mocks.updateRules.mockResolvedValue({ id: "c1", message: "Guardado." })
    const { showMessage } = renderForm()

    const quorum = screen.getByLabelText(/quórum para deliberar/i)
    await user.clear(quorum)
    await user.type(quorum, "50,5")
    await user.click(
      screen.getByRole("checkbox", { name: /limitar los poderes/i })
    )
    const proxies = screen.getByLabelText(/máximo de poderes/i)
    await user.clear(proxies)
    await user.type(proxies, "3")
    await user.click(
      screen.getByRole("radio", { name: /una unidad, un voto/i })
    )
    await user.click(saveButton())

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    expect(mocks.updateRules).toHaveBeenCalledWith({
      quorumPercent: 50.5,
      qualifiedMajorityPercent: 70,
      maxProxiesPerPerson: 3,
      votingBasis: "UNIT",
      delinquentCanVote: true,
      ordinaryNoticeDays: 15,
      extraordinaryNoticeDays: 15,
      saturdayIsBusinessDay: true,
    })
    expect(showMessage).toHaveBeenCalledWith("Guardado.")
  })

  it("queda en solo lectura sin el permiso de edición", () => {
    mocks.authorizedTo.mockReturnValue(false)
    renderForm()

    expect(screen.getByLabelText(/quórum para deliberar/i)).toBeDisabled()
    expect(
      screen.queryByRole("button", { name: /guardar reglamento/i })
    ).not.toBeInTheDocument()
    expect(screen.getByText(/solo lectura/i)).toBeInTheDocument()
  })

  it("exige los 15 días de antelación de la ordinaria", async () => {
    const user = userEvent.setup()
    renderForm()

    const ordinary = screen.getByLabelText(/antelación de la ordinaria/i)
    await user.clear(ordinary)
    await user.type(ordinary, "10")

    expect(screen.getByText(/entre 15 y 90/i)).toBeVisible()
    expect(saveButton()).toBeDisabled()
  })
})
