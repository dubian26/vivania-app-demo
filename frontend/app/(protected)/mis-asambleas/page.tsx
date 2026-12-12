import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { MyAssembliesList } from "@/components/my-assemblies/my-assemblies-list"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import type { MyAssemblyItemModel } from "@/models/my-assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"

// F2-11: assemblies where the current user owns a unit or holds a proxy.
export default async function MisAsambleasPage() {
  const cookie = (await cookies()).toString()

  let data: MyAssemblyItemModel[] | undefined
  let failure: unknown
  try {
    data = await createAssemblyRepo({ cookie }).listMine()
  } catch (error) {
    failure = error
  }

  if (isCondominiumNotSelected(failure)) {
    const userRepo = createUserRepo({ cookie })
    return (
      <SelectCondominiumCard
        condominiums={await userRepo.listMyCondominiums()}
      />
    )
  }
  if (!data) return <AccessDeniedCard message={errorMessage(failure)} />
  return <MyAssembliesList assemblies={data} />
}
