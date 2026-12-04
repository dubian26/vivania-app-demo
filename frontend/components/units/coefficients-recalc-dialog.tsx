"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { AuthButton } from "@/components/common/auth-button"
import { LoadingSpinner } from "@/components/common/loading-spinner"
import { Button } from "@/components/ui/button"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { formatArea, formatCoefficient } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import type {
  CoefficientProposal,
  CoefficientProposalRow,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { AlertTriangle, Calculator, Info, Loader2 } from "lucide-react"
import { useEffect, useState } from "react"
import { unitLabel } from "./units-table"

const DESCRIPTION =
  "Cada unidad activa recibe un coeficiente proporcional a su área " +
  "privada (área de la unidad ÷ área total × 100). La suma queda en " +
  "exactamente 100 %."
const LEGAL_NOTE =
  "El coeficiente legal es el que fija la escritura o el reglamento de " +
  "propiedad horizontal. Revisa la propuesta antes de aplicarla."
const NO_UNITS = "No hay unidades activas para recalcular."
const NO_CHANGES =
  "Los coeficientes actuales ya son proporcionales al área. No hay " +
  "nada que cambiar."

const missingAreaMessage = (count: number) => {
  const units =
    count === 1
      ? "1 unidad activa sin área privada (marcada abajo)"
      : `${count} unidades activas sin área privada (marcadas abajo)`
  return (
    `Hay ${units}. Registra el área para poder calcular los ` +
    "coeficientes por área."
  )
}

const changesMessage = (count: number) =>
  count === 1
    ? "1 unidad cambia de coeficiente."
    : `${count} unidades cambian de coeficiente.`

const isChanged = (row: CoefficientProposalRow) =>
  row.suggestedCoefficient !== null &&
  row.suggestedCoefficient !== row.currentCoefficient

interface ButtonProps {
  // Filled (primary) when the coefficients need to be normalized.
  highlight?: boolean
}

// Button for the coefficient card of the units summary.
export function CoefficientsRecalcButton({ highlight = false }: ButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <AuthButton
        permissionPath="/unidades/editar"
        type="button"
        variant={highlight ? "default" : "outline"}
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Calculator data-icon="inline-start" aria-hidden="true" />
        Recalcular por área
      </AuthButton>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <RecalcContent onClose={() => setOpen(false)} />}
      </Dialog>
    </>
  )
}

function RecalcContent({ onClose }: { onClose: () => void }) {
  const { showMessage } = useAppContext()
  const { refresh } = useRouteTransition()
  const { run: runLoad, loading: loadingProposal } = useAsync(true)
  const { run: runApply, loading: applying } = useAsync()
  const [proposal, setProposal] = useState<CoefficientProposal | null>(null)

  useEffect(() => {
    const load = async () => {
      const repo = createUnitRepo()
      const result = await runLoad(repo.coefficientProposal())
      if (result) setProposal(result)
    }
    load()
  }, [runLoad])

  const rows = proposal?.rows ?? []
  const missingArea = proposal?.missingArea ?? 0
  const changed = rows.filter(isChanged)
  const canApply =
    !loadingProposal &&
    !applying &&
    rows.length > 0 &&
    missingArea === 0 &&
    changed.length > 0

  const handleApply = async () => {
    if (!canApply) return
    const repo = createUnitRepo()
    const result = await runApply(repo.recalculateCoefficients())
    if (!result) return

    showMessage(result.message)
    onClose()
    refresh()
  }

  return (
    <DialogContent
      className={cn(
        "max-h-[calc(100dvh-2rem)] overflow-y-auto",
        "sm:max-w-2xl"
      )}
    >
      <DialogHeader>
        <DialogTitle>Recalcular coeficientes por área</DialogTitle>
        <DialogDescription>{DESCRIPTION}</DialogDescription>
      </DialogHeader>

      {loadingProposal || !proposal ? (
        <div role="status" className="flex justify-center py-10">
          {loadingProposal && <LoadingSpinner label="Calculando…" />}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <ProposalStatus proposal={proposal} changedCount={changed.length} />
          {rows.length > 0 && <ProposalTable rows={rows} />}
          <p
            className={cn(
              "flex items-start gap-2 text-xs",
              "text-muted-foreground"
            )}
          >
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {LEGAL_NOTE}
          </p>
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={applying}
        >
          Cancelar
        </Button>
        <Button type="button" onClick={handleApply} disabled={!canApply}>
          {applying && (
            <Loader2 className="animate-spin" data-icon="inline-start" />
          )}
          Aplicar coeficientes
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

interface StatusProps {
  proposal: CoefficientProposal
  changedCount: number
}

function ProposalStatus({ proposal, changedCount }: StatusProps) {
  if (proposal.rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{NO_UNITS}</p>
  }

  if (proposal.missingArea > 0) {
    return (
      <p
        role="alert"
        className={cn(
          "flex items-start gap-2 rounded-lg border p-3 text-sm",
          "border-amber-500/40 bg-amber-500/10",
          "text-amber-800 dark:text-amber-300"
        )}
      >
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {missingAreaMessage(proposal.missingArea)}
      </p>
    )
  }

  const totalArea = formatArea(proposal.totalArea)
  const currentTotal = formatCoefficient(proposal.currentTotal)
  const changes = changedCount > 0 ? changesMessage(changedCount) : NO_CHANGES

  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      <p>
        Área activa total:{" "}
        <span className="font-medium text-foreground">{totalArea}</span>. Suma
        actual:{" "}
        <span className="font-medium text-foreground">{currentTotal}</span>
        {" → "}
        <span className="font-medium text-foreground">100 %</span>.
      </p>
      <p>{changes}</p>
    </div>
  )
}

function ProposalTable({ rows }: { rows: CoefficientProposalRow[] }) {
  return (
    <div className="max-h-80 overflow-y-auto rounded-lg border">
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow>
            <TableHead className="px-3">Unidad</TableHead>
            <TableHead className="px-3 text-right">Área</TableHead>
            <TableHead className="px-3 text-right">Actual</TableHead>
            <TableHead className="px-3 text-right">Sugerido</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <ProposalRow key={row.id} row={row} />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ProposalRow({ row }: { row: CoefficientProposalRow }) {
  const changed = isChanged(row)
  const missing = row.area === null
  const suggested =
    row.suggestedCoefficient === null
      ? "—"
      : formatCoefficient(row.suggestedCoefficient)

  return (
    <TableRow className={cn(missing && "bg-amber-500/10")}>
      <TableCell className="px-3 font-medium">{unitLabel(row)}</TableCell>
      <TableCell
        className={cn(
          "px-3 text-right tabular-nums",
          missing
            ? "font-medium text-amber-700 dark:text-amber-400"
            : "text-muted-foreground"
        )}
      >
        {missing ? "Sin área" : formatArea(row.area)}
      </TableCell>
      <TableCell
        className={cn(
          "px-3 text-right text-muted-foreground tabular-nums",
          changed && "line-through"
        )}
      >
        {formatCoefficient(row.currentCoefficient)}
      </TableCell>
      <TableCell
        className={cn(
          "px-3 text-right tabular-nums",
          changed ? "font-semibold text-primary" : "text-muted-foreground"
        )}
      >
        {suggested}
      </TableCell>
    </TableRow>
  )
}
