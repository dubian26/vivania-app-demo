"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { AuthButton } from "@/components/common/auth-button"
import { Input } from "@/components/ui/input"
import { useDebouncedSearch } from "@/hooks/use-debounced-search"
import {
  UNIT_TYPE_LABELS,
  UNIT_TYPES,
  type UnitType,
} from "@/models/unit-model"
import { Plus, Search, Upload } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"
import { UnitFormDialog } from "./unit-form-dialog"
import { UnitsImportDialog } from "./units-import-dialog"
import { cn } from "@/lib/utils"

const ALL_TYPES = "ALL"

interface Props {
  search: string
  type?: UnitType
}

export function UnitsFilters({ search, type }: Props) {
  const { replace, refresh } = useRouteTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [term, setTerm] = useDebouncedSearch(search)
  const [createOpen, setCreateOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const handleTypeChange = (value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (!value || value === ALL_TYPES) params.delete("type")
    else params.set("type", value)
    const query = params.toString()
    replace(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <>
      <div
        className={cn(
          "flex flex-col gap-3",
          "lg:flex-row lg:items-center lg:justify-between"
        )}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className={cn(
                "absolute top-1/2 left-3 size-4 -translate-y-1/2",
                "text-muted-foreground"
              )}
            />
            <Input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Buscar por número, torre o persona"
              className="pl-9"
              aria-label="Buscar unidades"
            />
          </div>
          <Select value={type ?? ALL_TYPES} onValueChange={handleTypeChange}>
            <SelectTrigger
              className="w-full sm:w-48"
              aria-label="Filtrar por tipo de unidad"
            >
              <SelectValue>
                {type ? UNIT_TYPE_LABELS[type] : "Todos los tipos"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TYPES}>Todos los tipos</SelectItem>
              {UNIT_TYPES.map((item) => (
                <SelectItem key={item} value={item}>
                  {UNIT_TYPE_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <AuthButton
            permissionPath="/unidades/importar"
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => setImportOpen(true)}
          >
            <Upload data-icon="inline-start" />
            Importar
          </AuthButton>
          <AuthButton
            permissionPath="/unidades/nuevo"
            type="button"
            className="w-full sm:w-auto"
            onClick={() => setCreateOpen(true)}
          >
            <Plus data-icon="inline-start" />
            Nueva unidad
          </AuthButton>
        </div>
      </div>
      <UnitFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => refresh()}
      />
      <UnitsImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => refresh()}
      />
    </>
  )
}
