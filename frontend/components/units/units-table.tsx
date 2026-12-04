"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { ScrollPagination } from "@/components/common/scroll-pagination"
import { Badge } from "@/components/ui/badge"
import { useAppContext } from "@/contexts/app-context"
import { formatArea, formatCoefficient } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import {
  RESIDENT_RELATION_LABELS,
  UNIT_TYPE_LABELS,
  type UnitModel,
  type UnitType,
} from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { DoorOpen, Percent, UsersRound } from "lucide-react"
import { useCallback, useRef, useState } from "react"
import { UnitRowActions } from "./unit-row-actions"

const PAGE_SIZE = 20

const EMPTY_MESSAGE =
  "Aún no hay unidades. Créalas una a una o impórtalas desde un " +
  "archivo CSV."
const PENDING_TITLE =
  "Coeficiente en 0 %: usa «Recalcular por área» en el resumen."
const EMPTY_FILTERED_MESSAGE = "No hay unidades que coincidan con los filtros."

export const unitLabel = (unit: Pick<UnitModel, "tower" | "number">) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

interface Props {
  initialUnits: UnitModel[]
  initialTotalRows: number
  search?: string
  type?: UnitType
}

function Residents({ unit }: { unit: UnitModel }) {
  if (unit.residents.length === 0)
    return (
      <span className="text-muted-foreground">Sin personas vinculadas</span>
    )

  const [first, ...rest] = unit.residents
  const names = unit.residents.map((resident) => resident.fullName)
  const allNames = names.join(", ")
  return (
    <span className="block truncate" title={allNames}>
      {first.fullName}
      <span className="text-muted-foreground">
        {" "}
        ({RESIDENT_RELATION_LABELS[first.relation].toLowerCase()})
      </span>
      {rest.length > 0 && (
        <span className="text-muted-foreground"> +{rest.length}</span>
      )}
    </span>
  )
}

export function UnitsTable({
  initialUnits,
  initialTotalRows,
  search,
  type,
}: Props) {
  const { showError } = useAppContext()
  const [units, setUnits] = useState(initialUnits)
  const [totalRows, setTotalRows] = useState(initialTotalRows)
  const [loading, setLoading] = useState(false)
  const loadingRef = useRef(false)
  const hasMore = units.length < totalRows

  const handleLoadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return
    loadingRef.current = true
    setLoading(true)
    try {
      const unitRepo = createUnitRepo()
      const next = await unitRepo.search({
        skip: units.length,
        take: PAGE_SIZE,
        search,
        type,
      })
      setUnits((prev) => [...prev, ...next.data])
      setTotalRows(next.totalRows)
    } catch (error) {
      showError(error)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [hasMore, units.length, search, type, showError])

  const filtered = Boolean(search || type)

  return (
    <div className="flex w-full flex-col">
      <div
        className={cn(
          "w-full overflow-hidden rounded-xl",
          "border border-border bg-card"
        )}
      >
        <Table
          aria-busy={loading}
          className="block w-full lg:table lg:table-fixed"
        >
          <TableHeader className="hidden lg:table-header-group">
            <TableRow className="[&>th]:font-semibold">
              <TableHead className="h-10 w-[22%] px-3">
                <span className="flex items-center gap-2">
                  <DoorOpen
                    aria-hidden="true"
                    className="size-3.5 text-primary"
                  />
                  Unidad
                </span>
              </TableHead>
              <TableHead className="h-10 w-[14%] px-3">Tipo</TableHead>
              <TableHead className="h-10 w-[12%] px-3 text-right">
                Área
              </TableHead>
              <TableHead className="h-10 w-[14%] px-3 text-right">
                <span className="flex items-center justify-end gap-2">
                  <Percent
                    aria-hidden="true"
                    className="size-3.5 text-primary"
                  />
                  Coeficiente
                </span>
              </TableHead>
              <TableHead className="h-10 w-[26%] px-3">
                <span className="flex items-center gap-2">
                  <UsersRound
                    aria-hidden="true"
                    className="size-3.5 text-primary"
                  />
                  Personas
                </span>
              </TableHead>
              <TableHead className="h-10 w-[12%] px-3 text-right">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="block divide-y-0 p-2 lg:table-row-group lg:p-0">
            {units.length === 0 ? (
              <TableRow
                className={cn(
                  "grid grid-cols-1 rounded-lg border border-border/70",
                  "bg-content",
                  "lg:table-row lg:rounded-none lg:border-x-0",
                  "lg:border-t-0 lg:border-b lg:bg-transparent"
                )}
              >
                <TableCell
                  colSpan={6}
                  className={cn(
                    "col-span-1 block px-3 py-7 text-center text-sm",
                    "text-muted-foreground",
                    "lg:table-cell"
                  )}
                >
                  {filtered ? EMPTY_FILTERED_MESSAGE : EMPTY_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              units.map((unit) => {
                const label = unitLabel(unit)
                return (
                  <TableRow
                    key={unit.id}
                    className={cn(
                      "mb-2 grid grid-cols-[minmax(0,1fr)_auto]",
                      "items-center gap-x-2",
                      "rounded-lg border border-border/70 bg-content",
                      "px-2.5 py-2",
                      "transition-colors last:mb-0 hover:bg-muted/40",
                      "lg:mb-0 lg:table-row lg:rounded-none lg:border-x-0",
                      "lg:border-t-0 lg:border-b lg:bg-transparent",
                      "lg:px-0 lg:py-0 lg:hover:bg-muted/40",
                      !unit.active && "opacity-60"
                    )}
                  >
                    <TableCell className="min-w-0 p-0 lg:p-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            "leading-5 font-medium"
                          )}
                        >
                          {label}
                        </span>
                        {!unit.active && (
                          <Badge variant="destructive">Inactiva</Badge>
                        )}
                        {unit.active && unit.coefficient === 0 && (
                          <Badge
                            variant="outline"
                            title={PENDING_TITLE}
                            className={cn(
                              "border-amber-500/40 bg-amber-500/10",
                              "text-amber-700 dark:text-amber-400"
                            )}
                          >
                            Sin coeficiente
                          </Badge>
                        )}
                      </span>
                      <span
                        className={cn(
                          "flex flex-wrap gap-x-2 text-xs leading-4",
                          "text-muted-foreground",
                          "lg:hidden"
                        )}
                      >
                        <span>{UNIT_TYPE_LABELS[unit.type]}</span>
                        <span
                          className={cn(
                            "font-medium text-foreground",
                            "tabular-nums"
                          )}
                        >
                          {formatCoefficient(unit.coefficient)}
                        </span>
                        {unit.area !== null && (
                          <span className="tabular-nums">
                            {formatArea(unit.area)}
                          </span>
                        )}
                      </span>
                      <span className="block pt-1 text-xs leading-4 lg:hidden">
                        <Residents unit={unit} />
                      </span>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "hidden text-sm text-muted-foreground",
                        "lg:table-cell"
                      )}
                    >
                      {UNIT_TYPE_LABELS[unit.type]}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "hidden text-right text-sm text-muted-foreground",
                        "tabular-nums",
                        "lg:table-cell"
                      )}
                    >
                      {formatArea(unit.area)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "hidden text-right text-sm font-medium",
                        "tabular-nums",
                        "lg:table-cell"
                      )}
                    >
                      {formatCoefficient(unit.coefficient)}
                    </TableCell>
                    <TableCell className="hidden min-w-0 text-sm lg:table-cell">
                      <Residents unit={unit} />
                    </TableCell>
                    <TableCell
                      className={cn(
                        "w-fit justify-self-end p-0",
                        "lg:w-[12%] lg:p-3"
                      )}
                    >
                      <UnitRowActions unit={unit} label={label} />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ScrollPagination
        loading={loading}
        hasMore={hasMore}
        loadedRows={units.length}
        totalRows={totalRows}
        onLoadMore={handleLoadMore}
      />
    </div>
  )
}
