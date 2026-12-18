import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { MyUnitsView } from "@/components/my-units/my-units-view"
import type { MyUnitModel, MyUnitsModel } from "@/models/unit-model"
import { renderWithApp } from "./app-render"

const normalizeSpaces = (text: string | null) =>
  (text ?? "").replace(/\s/g, " ")

function unit(overrides: Partial<MyUnitModel>): MyUnitModel {
  return {
    id: "u1",
    type: "APARTMENT",
    tower: "Torre 2",
    number: "304",
    area: 60,
    coefficient: 2.264151,
    relation: "OWNER",
    startDate: "2024-03-01",
    others: [],
    ...overrides,
  }
}

function data(units: MyUnitModel[], ownedCoefficient: number): MyUnitsModel {
  return {
    condominium: {
      id: "c1",
      name: "Conjunto Residencial Los Almendros",
      taxId: "900123456-1",
      address: "Calle 45 # 12-30",
      city: "Bogotá",
      phone: "6015551234",
      email: null,
    },
    rules: {
      quorumPercent: 50,
      qualifiedMajorityPercent: 70,
      maxProxiesPerPerson: null,
      votingBasis: "COEFFICIENT",
      delinquentCanVote: true,
      ordinaryNoticeDays: 15,
      extraordinaryNoticeDays: 15,
      saturdayIsBusinessDay: true,
    },
    units,
    ownedCoefficient,
  }
}

describe("MyUnitsView", () => {
  it("muestra las unidades, el coeficiente propio y las reglas", () => {
    const units = [
      unit({
        others: [{ fullName: "Mario Ortiz", relation: "RESIDENT" }],
      }),
      unit({
        id: "u2",
        type: "PARKING",
        tower: "",
        number: "P-12",
        area: null,
        coefficient: 0.35,
        relation: "TENANT",
      }),
    ]

    renderWithApp(
      <MyUnitsView data={data(units, 2.264151)} firstName="Natalia" />
    )

    expect(
      screen.getByText(/natalia, estas son tus unidades en conjunto/i)
    ).toBeInTheDocument()
    expect(screen.getByText("Apartamento 304 · Torre 2")).toBeInTheDocument()
    expect(screen.getByText("Parqueadero P-12")).toBeInTheDocument()
    expect(screen.getByText("Mario Ortiz")).toBeInTheDocument()
    expect(screen.getByText("—")).toBeInTheDocument()

    const weight = screen.getByText(/tu coeficiente como propietario/i)
    const card = weight.closest("div")?.parentElement ?? document.body
    expect(normalizeSpaces(card.textContent)).toContain("2,264151 %")

    expect(screen.getByText("Más del 50 %")).toBeInTheDocument()
    expect(screen.getByText("Sin límite")).toBeInTheDocument()
    expect(screen.getByText(/NIT 900123456-1/)).toBeInTheDocument()
  })

  it("explica cuando la persona no tiene unidades vinculadas", () => {
    renderWithApp(<MyUnitsView data={data([], 0)} />)

    expect(
      screen.getByText(/todavía no tienes unidades vinculadas/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/peso de tu voto/i)).toBeInTheDocument()
  })

  it("aclara que un arrendatario no vota en la asamblea", () => {
    const tenant = unit({ relation: "TENANT" })

    renderWithApp(<MyUnitsView data={data([tenant], 0)} />)

    expect(screen.getByText("Arrendatario")).toBeInTheDocument()
    expect(screen.getByText(/no votas en la asamblea/i)).toBeInTheDocument()
  })
})
