"use client"

import { ScrollPagination } from "@/components/common/scroll-pagination"
import { useAppContext } from "@/contexts/app-context"
import { formatAssemblyDate, formatAssemblyTime } from "@/lib/assembly-schedule"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_MODALITY_LABELS,
  ASSEMBLY_TYPE_LABELS,
  type AssemblyModel,
  type AssemblyStatus,
} from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { CalendarDays, Clock, MapPin } from "lucide-react"
import { useCallback, useRef, useState } from "react"
import { AssemblyCardSkeleton } from "./assemblies-skeleton"
import { AssemblyRowActions } from "./assembly-row-actions"
import { AssemblyStatusBadge } from "./assembly-status-badge"

const PAGE_SIZE = 20

const EMPTY_MESSAGE =
  "Aún no hay asambleas. Crea la primera con «Nueva asamblea»: queda en " +
  "borrador hasta que la convoques."
const EMPTY_FILTERED_MESSAGE = "No hay asambleas en ese estado."

export const assemblyLabel = (assembly: Pick<AssemblyModel, "type">) =>
  `Asamblea ${ASSEMBLY_TYPE_LABELS[assembly.type].toLowerCase()}`

interface Props {
  initialAssemblies: AssemblyModel[]
  initialTotalRows: number
  status?: AssemblyStatus
}

function AssemblyCard({ assembly }: { assembly: AssemblyModel }) {
  const label = assemblyLabel(assembly)
  const modality = ASSEMBLY_MODALITY_LABELS[assembly.modality]
  return (
    <li
      className={cn(
        "flex items-start justify-between gap-3",
        "rounded-lg border border-border/70 bg-content p-3",
        "transition-colors hover:bg-muted/40"
      )}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm leading-5 font-medium">{label}</h2>
          <AssemblyStatusBadge status={assembly.status} />
          <span className="text-xs text-muted-foreground">{modality}</span>
        </div>
        <div
          className={cn(
            "flex flex-col gap-1 text-sm text-muted-foreground",
            "sm:flex-row sm:flex-wrap sm:gap-x-4"
          )}
        >
          <span className="flex items-center gap-1.5">
            <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="first-letter:uppercase">
              {formatAssemblyDate(assembly.scheduledAt)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <Clock aria-hidden="true" className="size-3.5 shrink-0" />
            {formatAssemblyTime(assembly.scheduledAt)}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{assembly.location}</span>
          </span>
        </div>
      </div>
      <AssemblyRowActions assembly={assembly} label={label} />
    </li>
  )
}

export function AssembliesList({
  initialAssemblies,
  initialTotalRows,
  status,
}: Props) {
  const { showError } = useAppContext()
  const [assemblies, setAssemblies] = useState(initialAssemblies)
  const [totalRows, setTotalRows] = useState(initialTotalRows)
  const [loading, setLoading] = useState(false)
  const loadingRef = useRef(false)
  const hasMore = assemblies.length < totalRows

  const handleLoadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return
    loadingRef.current = true
    setLoading(true)
    try {
      const repo = createAssemblyRepo()
      const next = await repo.search({
        skip: assemblies.length,
        take: PAGE_SIZE,
        status,
      })
      setAssemblies((prev) => [...prev, ...next.data])
      setTotalRows(next.totalRows)
    } catch (error) {
      showError(error)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [hasMore, assemblies.length, status, showError])

  if (assemblies.length === 0) {
    return (
      <p
        className={cn(
          "rounded-xl border border-border bg-card px-3 py-7",
          "text-center text-sm text-muted-foreground"
        )}
      >
        {status ? EMPTY_FILTERED_MESSAGE : EMPTY_MESSAGE}
      </p>
    )
  }

  return (
    <div className="flex w-full flex-col">
      <ul
        aria-busy={loading}
        className={cn(
          "flex flex-col gap-2 rounded-xl border border-border bg-card p-2"
        )}
      >
        {assemblies.map((assembly) => (
          <AssemblyCard key={assembly.id} assembly={assembly} />
        ))}
        {loading && <AssemblyCardSkeleton />}
        {loading && <AssemblyCardSkeleton />}
      </ul>
      <ScrollPagination
        loading={loading}
        hasMore={hasMore}
        loadedRows={assemblies.length}
        totalRows={totalRows}
        onLoadMore={handleLoadMore}
      />
    </div>
  )
}
