import { PendingRegion } from "@/components/common/pending-region"
import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { UnitsFilters } from "@/components/units/units-filters"
import { UnitsSummary } from "@/components/units/units-summary"
import { UnitsTable } from "@/components/units/units-table"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { UNIT_TYPES, type UnitType } from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"
import { randomUUID } from "node:crypto"

const PAGE_SIZE = 20

interface Props {
  searchParams: Promise<{ search?: string; type?: string }>
}

// Units (unidades privadas) of the active condominium.
export default async function UnidadesPage({ searchParams }: Props) {
  const params = await searchParams
  const search = params.search?.trim() || undefined
  const type = UNIT_TYPES.includes(params.type as UnitType)
    ? (params.type as UnitType)
    : undefined
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createUnitRepo({ cookie })

  let data
  try {
    const [summary, result] = await Promise.all([
      repo.summary(),
      repo.search({ skip: 0, take: PAGE_SIZE, search, type }),
    ])
    data = { summary, result }
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {data.summary && <UnitsSummary summary={data.summary} />}
      <UnitsFilters search={search ?? ""} type={type} />
      <PendingRegion>
        <UnitsTable
          key={randomUUID()}
          initialUnits={data.result.data}
          initialTotalRows={data.result.totalRows}
          search={search}
          type={type}
        />
      </PendingRegion>
    </div>
  )
}
