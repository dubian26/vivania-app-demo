import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { PendingRegion } from "@/components/common/pending-region"
import { AssembliesList } from "@/components/assemblies/assemblies-list"
import { AssembliesListSkeleton } from "@/components/assemblies/assemblies-skeleton"
import { AssembliesToolbar } from "@/components/assemblies/assemblies-toolbar"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { ASSEMBLY_STATUSES, type AssemblyStatus } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"
import { randomUUID } from "node:crypto"

const PAGE_SIZE = 20

interface Props {
  searchParams: Promise<{ status?: string }>
}

// F2-01/F2-02: assemblies of the active condominium.
export default async function AsambleasPage({ searchParams }: Props) {
  const params = await searchParams
  const status = ASSEMBLY_STATUSES.includes(params.status as AssemblyStatus)
    ? (params.status as AssemblyStatus)
    : undefined
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let result
  try {
    result = await repo.search({ skip: 0, take: PAGE_SIZE, status })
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
      <AssembliesToolbar status={status} />
      <PendingRegion pendingFallback={<AssembliesListSkeleton />}>
        <AssembliesList
          key={randomUUID()}
          initialAssemblies={result.data}
          initialTotalRows={result.totalRows}
          status={status}
        />
      </PendingRegion>
    </div>
  )
}
