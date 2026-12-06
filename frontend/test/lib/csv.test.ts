import { describe, expect, it } from "vitest"
import { parseCsv, toUnitRows, UNITS_TEMPLATE_CSV } from "@/lib/csv"

describe("parseCsv", () => {
  it("detecta el punto y coma que usa Excel en español", () => {
    const rows = parseCsv("tipo;numero\nApartamento;101\n")

    expect(rows).toEqual([
      ["tipo", "numero"],
      ["Apartamento", "101"],
    ])
  })

  it("acepta comas, tabulaciones, BOM y saltos de línea \\r\\n", () => {
    const withComma = parseCsv("﻿tipo,numero\r\nCasa,7\r\n")
    const withTab = parseCsv("tipo\tnumero\nCasa\t7")

    expect(withComma).toEqual([
      ["tipo", "numero"],
      ["Casa", "7"],
    ])
    expect(withTab).toEqual(withComma)
  })

  it("respeta comillas, comillas escapadas y delimitadores dentro", () => {
    const text = 'tipo;numero\n"Local; esquina";"A ""1"""\n'

    const rows = parseCsv(text)

    expect(rows[1]).toEqual(["Local; esquina", 'A "1"'])
  })

  it("descarta las filas vacías", () => {
    const rows = parseCsv("tipo;numero\n;\n\nCasa;1\n")

    expect(rows).toEqual([
      ["tipo", "numero"],
      ["Casa", "1"],
    ])
  })
})

describe("toUnitRows", () => {
  it("convierte la plantilla en filas de importación", () => {
    const parsed = toUnitRows(parseCsv(UNITS_TEMPLATE_CSV))

    expect(parsed.missingColumns).toEqual([])
    expect(parsed.rows).toEqual([
      {
        type: "APARTMENT",
        tower: "Torre 1",
        number: "101",
        area: "72,5",
        coefficient: "2,735849",
      },
      {
        type: "APARTMENT",
        tower: "Torre 1",
        number: "102",
        area: "60",
        coefficient: "2,264151",
      },
      {
        type: "PARKING",
        tower: "",
        number: "P-01",
        area: "12",
        coefficient: "0,350000",
      },
    ])
  })

  it("reconoce encabezados con tildes, mayúsculas y alias", () => {
    const table = [
      ["Tipo de unidad", "Bloque", "Número", "Área (m2)", "Coeficiente (%)"],
      ["Local comercial", "B", "5", "", "1,5"],
      ["oficina", "", "301", "40", "2"],
    ]

    const { rows, missingColumns } = toUnitRows(table)

    expect(missingColumns).toEqual([])
    expect(rows[0]).toEqual({
      type: "COMMERCIAL",
      tower: "B",
      number: "5",
      area: null,
      coefficient: "1,5",
    })
    expect(rows[1].type).toBe("OFFICE")
  })

  it("deja pasar tipos desconocidos para que el servidor los reporte", () => {
    const table = [
      ["tipo", "numero", "coeficiente"],
      ["Castillo", "1", "10"],
    ]

    const { rows } = toUnitRows(table)

    expect(rows[0].type).toBe("Castillo")
  })

  it("informa las columnas obligatorias que faltan", () => {
    const { missingColumns } = toUnitRows([["torre", "area"]])

    expect(missingColumns).toEqual(["tipo", "numero", "coeficiente"])
  })
})
