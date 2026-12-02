import { PendingRegion } from "@/components/common/pending-region"
import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { CondominiumsFilters } from "@/components/condominium/condominiums-filters"
import { CondominiumsTable } from "@/components/condominium/condominiums-table"
import { errorMessage } from "@/lib/condominium-page"
import type { SearchParams } from "@/models/search-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { cookies } from "next/headers"
import { randomUUID } from "node:crypto"

const PAGE_SIZE = 10

interface Props {
  searchParams: Promise<SearchParams>
}

// Platform administration of condominiums (tenants).
export default async function CopropiedadesPage({ searchParams }: Props) {
  const params = await searchParams
  const search = params.search?.trim() || undefined
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()

  let result
  try {
    const condominiumRepo = createCondominiumRepo({ cookie })
    result = await condominiumRepo.search({
      skip: 0,
      take: PAGE_SIZE,
      search,
    })
  } catch (error) {
    return <AccessDeniedCard message={errorMessage(error)} />
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <CondominiumsFilters search={search ?? ""} />
      <PendingRegion>
        <CondominiumsTable
          key={randomUUID()}
          initialCondominiums={result.data}
          initialTotalRows={result.totalRows}
          search={search}
        />
      </PendingRegion>
    </div>
  )
}
