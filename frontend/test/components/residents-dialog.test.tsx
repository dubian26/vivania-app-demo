import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ResidentsDialog } from "@/components/units/residents-dialog"
import { CustomError } from "@/lib/custom-error"
import { todayIso } from "@/lib/date-utility"
import type { UnitModel, UnitResidentModel } from "@/models/unit-model"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({
  listResidents: vi.fn(),
  addResident: vi.fn(),
  endResident: vi.fn(),
}))

vi.mock("@/repositories/unit-repository", () => ({
  createUnitRepo: () => mocks,
}))

const UNIT: UnitModel = {
  id: "unit-1",
  condominiumId: "condo-1",
  type: "APARTMENT",
  tower: "Torre 1",
  number: "101",
  area: 72.5,
  coefficient: 2.735849,
  active: true,
  createdAt: "",
  updatedAt: "",
  residents: [],
}

const shiftDays = (days: number) => {
  const date = new Date(`${todayIso()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  const iso = date.toISOString()
  return iso.slice(0, 10)
}

function resident(
  id: string,
  firstName: string,
  overrides: Partial<UnitResidentModel> = {}
): UnitResidentModel {
  return {
    id,
    unitId: UNIT.id,
    userId: `user-${id}`,
    relation: "OWNER",
    startDate: "2024-01-15",
    endDate: null,
    email: `${firstName.toLowerCase()}@correo.co`,
    firstName,
    lastName: "Prueba",
    userActive: true,
    ...overrides,
  }
}

const renderDialog = () => {
  const onChanged = vi.fn()
  const view = renderWithApp(
    <ResidentsDialog
      open
      unit={UNIT}
      unitLabel="Torre 1 - 101"
      onOpenChange={vi.fn()}
      onChanged={onChanged}
    />
  )
  return { ...view, onChanged }
}

describe("ResidentsDialog", () => {
  beforeEach(() => {
    mocks.listResidents.mockResolvedValue([])
  })

  it("separa las relaciones vigentes del historial (D-019)", async () => {
    mocks.listResidents.mockResolvedValue([
      resident("r1", "Adriana"),
      // A future end date keeps the link current until that day.
      resident("r2", "Bruno", {
        relation: "TENANT",
        endDate: shiftDays(30),
      }),
      resident("r3", "Carla", { endDate: "2025-06-30" }),
      resident("r4", "Dario", {
        relation: "RESIDENT",
        endDate: "2025-12-31",
      }),
    ])

    renderDialog()

    const linked = await screen.findByRole("region", {
      name: "Personas vinculadas",
    })
    const history = screen.getByRole("region", { name: "Historial" })

    expect(within(linked).getByText("Adriana Prueba")).toBeInTheDocument()
    expect(within(linked).getByText("Bruno Prueba")).toBeInTheDocument()
    expect(
      within(linked).getByText(`Hasta ${shiftDays(30)}`)
    ).toBeInTheDocument()

    // Most recent end first.
    const ended = within(history).getAllByRole("listitem")
    expect(ended[0]).toHaveTextContent("Dario Prueba")
    expect(ended[0]).toHaveTextContent("2024-01-15 a 2025-12-31")
    expect(ended[1]).toHaveTextContent("Carla Prueba")
  })

  it("muestra el estado vacío sin personas vinculadas", async () => {
    renderDialog()

    expect(
      await screen.findByText(/aún no hay personas vinculadas/i)
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("region", { name: "Historial" })
    ).not.toBeInTheDocument()
  })

  it("finaliza una relación con la fecha elegida y recarga", async () => {
    const user = userEvent.setup()
    mocks.listResidents.mockResolvedValueOnce([resident("r1", "Adriana")])
    mocks.endResident.mockResolvedValue({ id: "r1", message: "Finalizada." })
    const { onChanged, showMessage } = renderDialog()

    await user.click(
      await screen.findByRole("button", {
        name: /finalizar la relación de adriana prueba/i,
      })
    )
    const endDate = screen.getByLabelText(/fecha de fin/i)
    expect(endDate).toHaveValue(todayIso())
    expect(endDate).toHaveAttribute("min", "2024-01-15")

    await user.clear(endDate)
    await user.type(endDate, "2026-12-31")
    await user.click(screen.getByRole("button", { name: /^finalizar$/i }))

    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(mocks.endResident).toHaveBeenCalledWith("unit-1", "r1", {
      endDate: "2026-12-31",
    })
    expect(showMessage).toHaveBeenCalledWith("Finalizada.")
    expect(mocks.listResidents).toHaveBeenCalledTimes(2)
  })

  it("pide nombres para invitar un correo nuevo y vincula", async () => {
    const user = userEvent.setup()
    const namesRequired = CustomError.fromModel({
      type: "validation",
      code: "User.NamesRequiredToInvite",
      message: "Indica nombre y apellido para invitar a esta persona.",
      traceId: "t1",
      details: [],
    })
    mocks.addResident
      .mockRejectedValueOnce(namesRequired)
      .mockResolvedValueOnce({ id: "r9", message: "Persona vinculada." })
    const { onChanged, showError } = renderDialog()

    const submit = await screen.findByRole("button", {
      name: /vincular persona/i,
    })
    expect(submit).toBeDisabled()

    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      "nueva@correo.co"
    )
    await user.click(submit)

    const invite = await screen.findByRole("button", {
      name: /invitar y vincular/i,
    })
    expect(showError).not.toHaveBeenCalled()
    expect(invite).toBeDisabled()

    await user.type(screen.getByLabelText(/^nombre$/i), "Laura")
    await user.type(screen.getByLabelText(/^apellido$/i), "Gómez")
    await user.click(invite)

    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(mocks.addResident).toHaveBeenLastCalledWith("unit-1", {
      email: "nueva@correo.co",
      relation: "OWNER",
      startDate: null,
      firstName: "Laura",
      lastName: "Gómez",
    })
  })
})
