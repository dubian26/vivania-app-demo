"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { AuthButton } from "@/components/common/auth-button"
import { useRouteTransition } from "@/contexts/route-transition"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_STATUS_LABELS,
  ASSEMBLY_STATUSES,
  type AssemblyStatus,
} from "@/models/assembly-model"
import { Plus } from "lucide-react"
import { usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"
import { AssemblyFormDialog } from "./assembly-form-dialog"

const ALL_STATUSES = "ALL"

interface Props {
  status?: AssemblyStatus
}

export function AssembliesToolbar({ status }: Props) {
  const { replace, refresh } = useRouteTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)

  const handleStatusChange = (value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (!value || value === ALL_STATUSES) params.delete("status")
    else params.set("status", value)
    const query = params.toString()
    replace(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <>
      <div
        className={cn(
          "flex flex-col gap-3",
          "sm:flex-row sm:items-center sm:justify-between"
        )}
      >
        <Select
          value={status ?? ALL_STATUSES}
          onValueChange={handleStatusChange}
        >
          <SelectTrigger
            className="w-full sm:w-48"
            aria-label="Filtrar por estado"
          >
            <SelectValue>
              {status ? ASSEMBLY_STATUS_LABELS[status] : "Todos los estados"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>Todos los estados</SelectItem>
            {ASSEMBLY_STATUSES.map((item) => (
              <SelectItem key={item} value={item}>
                {ASSEMBLY_STATUS_LABELS[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <AuthButton
          permissionPath="/asambleas/nuevo"
          type="button"
          className="w-full sm:w-auto"
          onClick={() => setCreateOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Nueva asamblea
        </AuthButton>
      </div>
      <AssemblyFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => refresh()}
      />
    </>
  )
}
