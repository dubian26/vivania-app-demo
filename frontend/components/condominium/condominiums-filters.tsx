"use client"

import { AuthButton } from "@/components/common/auth-button"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { useDebouncedSearch } from "@/hooks/use-debounced-search"
import { Plus, Search } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useState } from "react"
import { CondominiumFormDialog } from "./condominium-form-dialog"

interface Props {
  search: string
}

export function CondominiumsFilters({ search }: Props) {
  const { refresh } = useRouteTransition()
  const [term, setTerm] = useDebouncedSearch(search)
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <>
      <div
        className={cn(
          "flex flex-col gap-3",
          "sm:flex-row sm:items-center sm:justify-between"
        )}
      >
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
            placeholder="Buscar por nombre, NIT o ciudad"
            className="pl-9"
            aria-label="Buscar copropiedades"
          />
        </div>
        <AuthButton
          permissionPath="/copropiedades/nuevo"
          type="button"
          className="w-full sm:w-auto"
          onClick={() => setCreateOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Nueva copropiedad
        </AuthButton>
      </div>
      <CondominiumFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
