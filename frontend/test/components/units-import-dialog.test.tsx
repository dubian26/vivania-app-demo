import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { UnitsImportDialog } from "@/components/units/units-import-dialog"
import { CustomError } from "@/lib/custom-error"
import { UNITS_TEMPLATE_CSV } from "@/lib/csv"
import { renderWithApp } from "./app-render"

const mocks = vi.hoisted(() => ({ import: vi.fn() }))

vi.mock("@/repositories/unit-repository", () => ({
  createUnitRepo: () => mocks,
}))

const csvFile = (content: string, name = "unidades.csv") =>
  new File([content], name, { type: "text/csv" })

const renderDialog = () => {
  const onOpenChange = vi.fn()
  const onImported = vi.fn()
  const view = renderWithApp(
    <UnitsImportDialog
      open
      onOpenChange={onOpenChange}
      onImported={onImported}
    />
  )
  return { ...view, onOpenChange, onImported }
}

const fileInput = () => screen.getByLabelText(/seleccionar archivo csv/i)

const normalizeSpaces = (text: string | null) =>
  (text ?? "").replace(/\s/g, " ")

describe("UnitsImportDialog", () => {
  it("muestra la vista previa con el total de coeficientes", async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.upload(fileInput(), csvFile(UNITS_TEMPLATE_CSV))

    const importButton = await screen.findByRole("button", {
      name: /importar 3 unidades/i,
    })
    expect(importButton).toBeEnabled()
    const summary = screen.getByText(/unidades · suman/i)
    expect(normalizeSpaces(summary.textContent)).toContain("5,35 %")
    expect(screen.getByText("P-01")).toBeInTheDocument()
    expect(screen.getAllByText("Apartamento")).toHaveLength(2)
  })

  it("rechaza archivos sin extensión CSV", async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderDialog()

    await user.upload(fileInput(), csvFile("x", "unidades.xlsx"))

    expect(await screen.findByRole("alert")).toHaveTextContent(/\.csv/)
    expect(
      screen.getByRole("button", { name: /importar\s+unidades/i })
    ).toBeDisabled()
  })

  it("informa las columnas obligatorias que faltan", async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.upload(fileInput(), csvFile("torre;area\nT1;50\n"))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Faltan columnas obligatorias: tipo, numero, coeficiente."
    )
  })

  it("importa las filas y cierra el diálogo", async () => {
    const user = userEvent.setup()
    mocks.import.mockResolvedValue({
      created: 3,
      updated: 0,
      totalCoefficient: 5.35,
      message: "3 unidades importadas.",
    })
    const { onImported, onOpenChange, showMessage } = renderDialog()

    await user.upload(fileInput(), csvFile(UNITS_TEMPLATE_CSV))
    await user.click(
      await screen.findByRole("button", { name: /importar 3 unidades/i })
    )

    await waitFor(() => expect(onImported).toHaveBeenCalled())
    const rows = mocks.import.mock.calls[0][0] as { number: string }[]
    expect(rows.map((row) => row.number)).toEqual(["101", "102", "P-01"])
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(showMessage).toHaveBeenCalledWith("3 unidades importadas.")
  })

  it("deja visibles los errores por fila del servidor", async () => {
    const user = userEvent.setup()
    const rowError = CustomError.fromModel({
      type: "validation",
      code: "Schema.ValidationError",
      message: "Errores de validación:",
      traceId: "t1",
      details: [{ property: "Fila 2", message: "La suma supera el 100 %." }],
    })
    mocks.import.mockRejectedValue(rowError)
    const { onImported, showError } = renderDialog()

    await user.upload(fileInput(), csvFile(UNITS_TEMPLATE_CSV))
    await user.click(
      await screen.findByRole("button", { name: /importar 3 unidades/i })
    )

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(/no se pudo importar/i)
    expect(alert).toHaveTextContent("La suma supera el 100 %.")
    expect(onImported).not.toHaveBeenCalled()
    expect(showError).not.toHaveBeenCalled()
  })
})
