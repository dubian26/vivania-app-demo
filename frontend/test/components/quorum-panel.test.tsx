import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { QuorumPanel } from "@/components/assemblies/quorum-panel"
import type { QuorumModel } from "@/models/desk-model"

const BASE: QuorumModel = {
  assemblyId: "assembly-1",
  status: "REGISTRATION",
  totalCoefficient: 100,
  presentCoefficient: 48.5,
  presentPercent: 48.5,
  requiredPercent: 50,
  reached: false,
  secondCall: false,
  owners: 3,
  attendees: 12,
  units: 19,
  left: 1,
  absent: 0,
  version: "v1",
}

describe("QuorumPanel", () => {
  it("muestra que falta quórum y quién se retiró", () => {
    render(<QuorumPanel quorum={BASE} />)
    expect(screen.getByText("Sin quórum")).toBeTruthy()
    expect(screen.getByText("48,5 %")).toBeTruthy()
    expect(
      screen.getByText("12 personas · 19 unidades · 1 se retiró")
    ).toBeTruthy()
    const meter = screen.getByRole("meter")
    expect(meter.getAttribute("aria-valuenow")).toBe("48.5")
  })

  it("marca el quórum cuando se supera el umbral", () => {
    render(
      <QuorumPanel
        quorum={{ ...BASE, presentPercent: 50.2, reached: true, left: 0 }}
      />
    )
    expect(screen.getByText("Hay quórum")).toBeTruthy()
    expect(screen.getByText("12 personas · 19 unidades")).toBeTruthy()
  })
})
