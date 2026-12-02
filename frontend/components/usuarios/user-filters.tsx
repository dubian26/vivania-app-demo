"use client"

import { AuthButton } from "@/components/common/auth-button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Plus, Search } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useDebouncedSearch } from "@/hooks/use-debounced-search"
import { useState } from "react"
import { UserFormDialog } from "./user-form-dialog"

interface Props {
  search: string
}

export function UserFilters({ search }: Props) {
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
            placeholder="Buscar por nombre o email"
            className="pl-9"
            aria-label="Buscar usuarios"
          />
        </div>
        <AuthButton
          permissionPath="/usuarios/nuevo"
          type="button"
          onClick={() => setCreateOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Nuevo Usuario
        </AuthButton>
      </div>
      <UserFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
