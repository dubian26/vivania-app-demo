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
import { cn } from "@/lib/utils"
import type { CondominiumModel } from "@/models/condominium-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { Building2, MapPin } from "lucide-react"
import { useCallback, useRef, useState } from "react"
import { CondominiumRowActions } from "./condominium-row-actions"

const PAGE_SIZE = 10

interface Props {
  initialCondominiums: CondominiumModel[]
  initialTotalRows: number
  search?: string
}

// Same responsive pattern as the roles table: cards on mobile, table on lg.
export function CondominiumsTable({
  initialCondominiums,
  initialTotalRows,
  search,
}: Props) {
  const { showError } = useAppContext()
  const [items, setItems] = useState(initialCondominiums)
  const [totalRows, setTotalRows] = useState(initialTotalRows)
  const [loading, setLoading] = useState(false)
  const loadingRef = useRef(false)
  const hasMore = items.length < totalRows

  const handleLoadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return
    loadingRef.current = true
    setLoading(true)

    try {
      const condominiumRepo = createCondominiumRepo()
      const next = await condominiumRepo.search({
        skip: items.length,
        take: PAGE_SIZE,
        search,
      })
      setItems((prev) => [...prev, ...next.data])
      setTotalRows(next.totalRows)
    } catch (error) {
      showError(error)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [hasMore, items.length, search, showError])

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
              <TableHead className="h-10 w-[34%] px-3">
                <span className="flex items-center gap-2">
                  <Building2
                    aria-hidden="true"
                    className="size-3.5 text-primary"
                  />
                  Copropiedad
                </span>
              </TableHead>
              <TableHead className="h-10 w-[24%] px-3">
                <span className="flex items-center gap-2">
                  <MapPin
                    aria-hidden="true"
                    className="size-3.5 text-primary"
                  />
                  Ubicación
                </span>
              </TableHead>
              <TableHead className="h-10 w-[20%] px-3">Contacto</TableHead>
              <TableHead className="h-10 w-[10%] px-3">Estado</TableHead>
              <TableHead className="h-10 w-[12%] px-3 text-right">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="block divide-y-0 p-2 lg:table-row-group lg:p-0">
            {items.length === 0 ? (
              <TableRow
                className={cn(
                  "grid grid-cols-1 rounded-lg border border-border/70",
                  "bg-content",
                  "lg:table-row lg:rounded-none lg:border-x-0",
                  "lg:border-t-0 lg:border-b lg:bg-transparent"
                )}
              >
                <TableCell
                  colSpan={5}
                  className={cn(
                    "col-span-1 block px-3 py-7 text-center text-sm",
                    "text-muted-foreground",
                    "lg:table-cell"
                  )}
                >
                  {search
                    ? "No hay copropiedades que coincidan con la búsqueda."
                    : "No hay copropiedades registradas."}
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow
                  key={item.id}
                  className={cn(
                    "mb-2 grid grid-cols-[minmax(0,1fr)_auto]",
                    "items-center gap-x-2",
                    "rounded-lg border border-border/70 bg-content px-2.5 py-2",
                    "transition-colors last:mb-0 hover:bg-muted/40",
                    "lg:mb-0 lg:table-row lg:rounded-none lg:border-x-0",
                    "lg:border-t-0 lg:border-b lg:bg-transparent",
                    "lg:px-0 lg:py-0 lg:hover:bg-muted/40",
                    !item.active && "opacity-70"
                  )}
                >
                  <TableCell className="min-w-0 p-0 lg:p-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "block truncate text-sm leading-5 font-medium",
                          "text-foreground"
                        )}
                        title={item.name}
                      >
                        {item.name}
                      </span>
                      {!item.active && (
                        <Badge variant="destructive" className="lg:hidden">
                          Inactiva
                        </Badge>
                      )}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-xs leading-4",
                        "text-muted-foreground"
                      )}
                    >
                      NIT {item.taxId}
                    </span>
                    <span
                      className={cn(
                        "block truncate pt-1 text-xs leading-4",
                        "text-muted-foreground",
                        "lg:hidden"
                      )}
                    >
                      {item.city} · {item.address}
                    </span>
                  </TableCell>
                  <TableCell className="hidden min-w-0 lg:table-cell">
                    <span className="block truncate text-sm">{item.city}</span>
                    <span
                      className="block truncate text-xs text-muted-foreground"
                      title={item.address}
                    >
                      {item.address}
                    </span>
                  </TableCell>
                  <TableCell
                    className={cn(
                      "hidden min-w-0 text-sm text-muted-foreground",
                      "lg:table-cell"
                    )}
                  >
                    <span
                      className="block truncate"
                      title={item.email ?? undefined}
                    >
                      {item.email ?? "—"}
                    </span>
                    <span className="block truncate text-xs">
                      {item.phone ?? ""}
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Badge variant={item.active ? "secondary" : "destructive"}>
                      {item.active ? "Activa" : "Inactiva"}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className={cn(
                      "w-fit justify-self-end p-0",
                      "lg:w-[12%] lg:p-3"
                    )}
                  >
                    <CondominiumRowActions condominium={item} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ScrollPagination
        loading={loading}
        hasMore={hasMore}
        loadedRows={items.length}
        totalRows={totalRows}
        onLoadMore={handleLoadMore}
      />
    </div>
  )
}
