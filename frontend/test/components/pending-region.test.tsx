import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AssembliesListSkeleton } from "@/components/assemblies/assemblies-skeleton"
import { PendingRegion } from "@/components/common/pending-region"

const mocks = vi.hoisted(() => ({ isPending: false }))

vi.mock("@/contexts/route-transition", () => ({
  useRouteTransition: () => ({ isPending: mocks.isPending }),
}))

describe("PendingRegion", () => {
  beforeEach(() => {
    mocks.isPending = false
  })

  it("muestra el contenido cuando no está cargando", () => {
    render(
      <PendingRegion pendingFallback={<AssembliesListSkeleton />}>
        <p>Lista de asambleas</p>
      </PendingRegion>
    )

    expect(screen.getByText("Lista de asambleas")).toBeVisible()
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("cambia el contenido por el skeleton mientras recarga", () => {
    mocks.isPending = true
    render(
      <PendingRegion pendingFallback={<AssembliesListSkeleton />}>
        <p>Lista de asambleas</p>
      </PendingRegion>
    )

    expect(screen.queryByText("Lista de asambleas")).toBeNull()
    expect(screen.getByRole("status")).toHaveTextContent("Cargando asambleas")
  })

  it("sin skeleton atenúa el contenido y muestra el indicador", () => {
    mocks.isPending = true
    render(
      <PendingRegion>
        <p>Unidades</p>
      </PendingRegion>
    )

    expect(screen.getByText("Unidades")).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Cargando…")
  })
})
