"use client"

import { AuthButton } from "@/components/common/auth-button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Plus, Search } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useDebouncedSearch } from "@/hooks/use-debounced-search"
import { useState } from "react"
import { RoleFormDialog } from "./role-form-dialog"

interface Props {
  search: string
}

export function RolesFilters({ search }: Props) {
  const { refresh } = useRouteTransition()
  const [term, setTerm] = useDebouncedSearch(search)
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className={cn(
              "absolute top-1/2 left-3 size-4 -translate-y-1/2",
              "text-muted-foreground"
            )}
          />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar por nombre o descripción"
            className="pl-9"
            aria-label="Buscar roles"
          />
        </div>
        <AuthButton
          permissionPath="/roles/nuevo"
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Nuevo Rol
        </AuthButton>
      </div>
      <RoleFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
