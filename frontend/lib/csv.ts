import {
  UNIT_TYPES,
  type UnitImportRow,
  type UnitType,
} from "@/models/unit-model"

const BOM = /^﻿/
const DELIMITERS = [";", ",", "\t"]

/** Picks the delimiter that splits the header line into most columns. */
function detectDelimiter(content: string) {
  const lines = content.split(/\r?\n/, 1)
  const header = lines[0] ?? ""
  const columns = (delimiter: string) => header.split(delimiter).length

  let best = DELIMITERS[0]
  for (const candidate of DELIMITERS) {
    if (columns(candidate) > columns(best)) best = candidate
  }
  return best
}

const isLineBreak = (char: string) => char === "\n" || char === "\r"

const hasContent = (row: string[]) => row.some((cell) => cell.trim() !== "")

/**
 * Minimal CSV parser (RFC 4180 quotes) with delimiter detection: Excel in
 * Spanish locales saves with ";" while other tools use ",".
 */
export function parseCsv(text: string): string[][] {
  const content = text.replace(BOM, "")
  const delimiter = detectDelimiter(content)

  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false

  const endField = () => {
    row.push(field)
    field = ""
  }
  const endRow = () => {
    endField()
    rows.push(row)
    row = []
  }

  for (let i = 0; i < content.length; i++) {
    const char = content[i]
    const next = content[i + 1]

    if (quoted) {
      const escapedQuote = char === '"' && next === '"'
      if (escapedQuote) {
        field += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      quoted = true
    } else if (char === delimiter) {
      endField()
    } else if (isLineBreak(char)) {
      // "\r\n" counts as a single line break.
      if (char === "\r" && next === "\n") i++
      endRow()
    } else {
      field += char
    }
  }

  const pending = field !== "" || row.length > 0
  if (pending) endRow()

  return rows.filter(hasContent)
}

/** Lower-case, trimmed and without accents ("Número" → "numero"). */
function normalize(value: string) {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()
  const decomposed = lower.normalize("NFD")
  return decomposed.replace(/[\u0300-\u036f]/g, "")
}

const HEADER_ALIASES: Record<keyof UnitImportRow, string[]> = {
  type: ["tipo", "type", "tipo de unidad"],
  tower: ["torre", "bloque", "torre/bloque", "tower", "interior"],
  number: ["numero", "unidad", "number", "apartamento", "no", "nro"],
  area: ["area", "area m2", "area (m2)", "metros"],
  coefficient: [
    "coeficiente",
    "coefficient",
    "coeficiente (%)",
    "coeficiente %",
  ],
}

const TYPE_ALIASES: Record<string, UnitType> = {
  apartamento: "APARTMENT",
  apto: "APARTMENT",
  casa: "HOUSE",
  local: "COMMERCIAL",
  "local comercial": "COMMERCIAL",
  oficina: "OFFICE",
  parqueadero: "PARKING",
  garaje: "PARKING",
  deposito: "STORAGE",
  "cuarto util": "STORAGE",
  otro: "OTHER",
}

/** Accepts the API code ("APARTMENT") or a Spanish name ("Apartamento"). */
function toUnitType(raw: string): UnitType {
  const upper = raw.toUpperCase()
  const codes: readonly string[] = UNIT_TYPES
  if (codes.includes(upper)) return upper as UnitType

  const alias = TYPE_ALIASES[normalize(raw)]
  // Unknown values travel as-is so the server reports them per row.
  return alias ?? (raw as UnitType)
}

export interface ParsedUnitsFile {
  rows: UnitImportRow[]
  missingColumns: string[]
}

/**
 * Maps a CSV with a header row to import rows (types accept Spanish names).
 */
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

  const missingColumns: string[] = []
  if (index.type === -1) missingColumns.push("tipo")
  if (index.number === -1) missingColumns.push("numero")
  if (index.coefficient === -1) missingColumns.push("coeficiente")

  const cell = (row: string[], i: number) => {
    if (i === -1) return ""
    const value = row[i] ?? ""
    return value.trim()
  }

  const rows = body.map((row) => {
    const rawType = cell(row, index.type)
    const type = toUnitType(rawType)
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
