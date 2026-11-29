import { UNIT_TYPES, type UnitImportRow, type UnitType } from "@/models/unit-model"

/**
 * Minimal CSV parser (RFC 4180 quotes) with delimiter detection: Excel in
 * Spanish locales saves with ";" while other tools use ",".
 */
export function parseCsv(text: string): string[][] {
  const content = text.replace(/^﻿/, "")
  const firstLine = content.split(/\r?\n/, 1)[0] ?? ""
  const delimiter = [";", ",", "\t"].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best
  )

  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false

  for (let i = 0; i < content.length; i++) {
    const char = content[i]
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') quoted = false
      else field += char
      continue
    }
    if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(field)
      field = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += char
  }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""))
}

const normalize = (value: string) =>
  value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

const HEADER_ALIASES: Record<keyof UnitImportRow, string[]> = {
  type: ["tipo", "type", "tipo de unidad"],
  tower: ["torre", "bloque", "torre/bloque", "tower", "interior"],
  number: ["numero", "unidad", "number", "apartamento", "no", "nro"],
  area: ["area", "area m2", "area (m2)", "metros"],
  coefficient: ["coeficiente", "coefficient", "coeficiente (%)", "coeficiente %"],
}

const TYPE_ALIASES: Record<string, UnitType> = {
  apartamento: "APARTMENT", apto: "APARTMENT", casa: "HOUSE",
  local: "COMMERCIAL", "local comercial": "COMMERCIAL", oficina: "OFFICE",
  parqueadero: "PARKING", garaje: "PARKING", deposito: "STORAGE",
  "cuarto util": "STORAGE", otro: "OTHER",
}

export interface ParsedUnitsFile {
  rows: UnitImportRow[]
  missingColumns: string[]
}

/** Maps a CSV with a header row to import rows (types accept Spanish names). */
export function toUnitRows(table: string[][]): ParsedUnitsFile {
  const [header = [], ...body] = table
  const columns = header.map(normalize)
  const indexOf = (key: keyof UnitImportRow) =>
    columns.findIndex((column) => HEADER_ALIASES[key].includes(column))

  const index = {
    type: indexOf("type"),
    tower: indexOf("tower"),
    number: indexOf("number"),
    area: indexOf("area"),
    coefficient: indexOf("coefficient"),
  }

  const missingColumns = [
    index.type === -1 && "tipo",
    index.number === -1 && "numero",
    index.coefficient === -1 && "coeficiente",
  ].filter(Boolean) as string[]

  const cell = (row: string[], i: number) => (i === -1 ? "" : (row[i] ?? "").trim())

  const rows = body.map((row) => {
    const rawType = cell(row, index.type)
    const upper = rawType.toUpperCase()
    const type = (UNIT_TYPES as readonly string[]).includes(upper)
      ? (upper as UnitType)
      : (TYPE_ALIASES[normalize(rawType)] ?? (rawType as UnitType))
    const area = cell(row, index.area)

    return {
      type,
      tower: cell(row, index.tower),
      number: cell(row, index.number),
      area: area === "" ? null : area,
      coefficient: cell(row, index.coefficient),
    }
  })

  return { rows, missingColumns }
}

export const UNITS_TEMPLATE_CSV =
  "tipo;torre;numero;area;coeficiente\n" +
  "Apartamento;Torre 1;101;72,5;2,735849\n" +
  "Apartamento;Torre 1;102;60;2,264151\n" +
  "Parqueadero;;P-01;12;0,350000\n"
