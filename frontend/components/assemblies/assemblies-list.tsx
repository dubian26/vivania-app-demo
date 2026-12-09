"use client"

import { ScrollPagination } from "@/components/common/scroll-pagination"
import { useAppContext } from "@/contexts/app-context"
import { cn } from "@/lib/utils"
import {
  ASSEMBLY_MODALITY_LABELS,
  type AssemblyModel,
  type AssemblyStatus,
} from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import Link from "next/link"
import { useCallback, useRef, useState } from "react"
import { AssemblyCardSkeleton } from "./assemblies-skeleton"
import { AssemblyRowActions } from "./assembly-row-actions"
import { AssemblySchedule, assemblyLabel } from "./assembly-schedule"
import { AssemblyStatusBadge } from "./assembly-status-badge"

const PAGE_SIZE = 20

const EMPTY_MESSAGE =
  "Aún no hay asambleas. Crea la primera con «Nueva asamblea»: queda en " +
  "borrador hasta que la convoques."
const EMPTY_FILTERED_MESSAGE = "No hay asambleas en ese estado."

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
        "relative flex items-start justify-between gap-3",
        "rounded-lg border border-border/70 bg-content p-3",
        "transition-colors hover:bg-muted/40",
        "has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/30"
      )}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm leading-5 font-medium">
            <Link
              href={`/asambleas/${assembly.id}`}
              className={cn(
                "underline-offset-4 hover:underline",
                "after:absolute after:inset-0 after:content-['']",
                "focus-visible:outline-none"
              )}
            >
              {label}
            </Link>
          </h2>
          <AssemblyStatusBadge status={assembly.status} />
          <span className="text-xs text-muted-foreground">{modality}</span>
        </div>
        <AssemblySchedule assembly={assembly} />
      </div>
      <div className="relative z-10">
        <AssemblyRowActions assembly={assembly} label={label} />
      </div>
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
