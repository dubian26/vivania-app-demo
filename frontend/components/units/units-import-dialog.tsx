"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { CustomError } from "@/lib/custom-error"
import { parseCsv, toUnitRows, UNITS_TEMPLATE_CSV } from "@/lib/csv"
import { formatCoefficient, parseDecimal } from "@/lib/number-format"
import type { ErrorDetail } from "@/models/error-model"
import {
  UNIT_TYPE_LABELS,
  type UnitImportRow,
  type UnitType,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react"
import { useId, useState, type ChangeEvent } from "react"
import { cn } from "@/lib/utils"

const MAX_ROWS = 2000
const PREVIEW_ROWS = 8

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => void
}

export function UnitsImportDialog({ open, onOpenChange, onImported }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ImportPanel onOpenChange={onOpenChange} onImported={onImported} />
      )}
    </Dialog>
  )
}

interface PanelProps {
  onOpenChange: (open: boolean) => void
  onImported: () => void
}

// Bulk load from a CSV saved from Excel. The server validates every row and
// applies all-or-nothing, upserting by (tower, number).
function ImportPanel({ onOpenChange, onImported }: PanelProps) {
  const inputId = useId()
  const { showError, showMessage } = useAppContext()
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<UnitImportRow[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const [serverErrors, setServerErrors] = useState<ErrorDetail[]>([])
  const [importing, setImporting] = useState(false)

  const previewRows = rows.slice(0, PREVIEW_ROWS)
  const coefficientOf = (row: UnitImportRow) => {
    const text = String(row.coefficient)
    return parseDecimal(text) ?? 0
  }
  const total = rows.reduce((sum, row) => sum + coefficientOf(row), 0)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    setRows([])
    setServerErrors([])
    setProblem(null)
    if (!file) return

    setFileName(file.name)
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setProblem(
        "El archivo debe ser .csv. En Excel usa Archivo › Guardar como › CSV."
      )
      return
    }

    const parsed = toUnitRows(parseCsv(await file.text()))
    if (parsed.missingColumns.length > 0) {
      setProblem(
        `Faltan columnas obligatorias: ${parsed.missingColumns.join(", ")}.`
      )
      return
    }
    if (parsed.rows.length === 0) {
      setProblem("El archivo no contiene filas de unidades.")
      return
    }
    if (parsed.rows.length > MAX_ROWS) {
      setProblem(`El archivo admite máximo ${MAX_ROWS} unidades.`)
      return
    }
    setRows(parsed.rows)
  }

  const handleImport = async () => {
    if (rows.length === 0 || importing) return
    setImporting(true)
    setServerErrors([])
    try {
      const unitRepo = createUnitRepo()
      const result = await unitRepo.import(rows)
      if (!result) return
      showMessage(result.message)
      onOpenChange(false)
      onImported()
    } catch (error) {
      // Row errors (or a whole-file rule such as the 100% coefficient limit)
      // stay visible next to the preview so the file can be fixed.
      if (
        error instanceof CustomError &&
        error.errorModel.type === "validation"
      ) {
        const { details, message } = error.errorModel
        setServerErrors(
          details.length > 0 ? details : [{ property: "", message }]
        )
      } else showError(error)
    } finally {
      setImporting(false)
    }
  }

  const downloadTemplate = () => {
    const blob = new Blob(["﻿" + UNITS_TEMPLATE_CSV], {
      type: "text/csv;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "plantilla-unidades.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <DialogContent
      className={cn(
        "max-h-[calc(100dvh-2rem)] overflow-y-auto",
        "sm:max-w-2xl"
      )}
    >
      <DialogHeader>
        <DialogTitle>Importar unidades</DialogTitle>
        <DialogDescription>
          Carga un archivo CSV con las columnas <b>tipo</b>, <b>torre</b>,{" "}
          <b>numero</b>, <b>area</b> y <b>coeficiente</b>. Las unidades
          existentes (misma torre y número) se actualizan; las demás se crean.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label
          htmlFor={inputId}
          className={cn(
            "flex flex-1 cursor-pointer items-center gap-3 rounded-lg",
            "border border-dashed border-primary/40 p-4",
            "transition-colors",
            "focus-within:ring-3 focus-within:ring-ring/30",
            "hover:bg-primary/5"
          )}
        >
          <FileSpreadsheet
            className="size-8 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="grid min-w-0">
            <span className="truncate text-sm font-medium">
              {fileName ?? "Seleccionar archivo CSV"}
            </span>
            <span className="text-xs text-muted-foreground">
              Separado por punto y coma o coma · máx. {MAX_ROWS} filas
            </span>
          </span>
          <input
            id={inputId}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={handleFile}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          className="sm:self-center"
          onClick={downloadTemplate}
        >
          <Download data-icon="inline-start" />
          Plantilla
        </Button>
      </div>

      {problem && (
        <p
          className={cn(
            "rounded-lg border border-destructive/40 bg-destructive/5",
            "p-3 text-sm text-destructive"
          )}
          role="alert"
        >
          {problem}
        </p>
      )}

      {serverErrors.length > 0 && (
        <div
          className={cn(
            "rounded-lg border border-destructive/40 bg-destructive/5",
            "p-3"
          )}
          role="alert"
        >
          <p className="mb-2 text-sm font-medium text-destructive">
            No se pudo importar. Corrige el archivo y vuelve a cargarlo:
          </p>
          <ul
            className={cn(
              "max-h-40 list-disc overflow-y-auto pl-5 text-sm",
              "text-destructive"
            )}
          >
            {serverErrors.map((detail, index) => (
              <li key={`${detail.property}-${index}`}>
                {detail.property && (
                  <span className="font-medium">{detail.property}: </span>
                )}
                {detail.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {rows.length > 0 && (
        <section aria-label="Vista previa" className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            <span className={cn("font-medium", "text-foreground")}>
              {rows.length}
            </span>{" "}
            unidades · suman{" "}
            <span className="font-medium text-foreground">
              {formatCoefficient(Math.round(total * 1e6) / 1e6)}
            </span>
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-md text-sm">
              <thead
                className={cn(
                  "bg-muted/50 text-left",
                  "text-xs text-muted-foreground"
                )}
              >
                <tr>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 font-medium">Torre</th>
                  <th className="px-3 py-2 font-medium">Número</th>
                  <th className="px-3 py-2 text-right font-medium">Área</th>
                  <th className="px-3 py-2 text-right font-medium">
                    Coeficiente
                  </th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, index) => (
                  <tr key={index} className="border-t border-border">
                    <td className="px-3 py-1.5">
                      {UNIT_TYPE_LABELS[row.type as UnitType] ?? (
                        <span className="text-destructive">
                          {row.type || "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5">{row.tower || "—"}</td>
                    <td className="px-3 py-1.5">{row.number}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {row.area ?? "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {row.coefficient}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > PREVIEW_ROWS && (
            <p className="text-xs text-muted-foreground">
              … y {rows.length - PREVIEW_ROWS} filas más.
            </p>
          )}
        </section>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={importing}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleImport}
          disabled={rows.length === 0 || importing}
        >
          {importing ? (
            <Loader2 className="animate-spin" data-icon="inline-start" />
          ) : (
            <Upload data-icon="inline-start" />
          )}
          Importar {rows.length > 0 ? rows.length : ""} unidades
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
