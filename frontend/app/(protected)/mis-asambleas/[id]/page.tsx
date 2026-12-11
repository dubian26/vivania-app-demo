import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { MyAssemblyView } from "@/components/my-assemblies/my-assembly-view"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import type { MyAssemblyModel } from "@/models/my-assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"

interface Props {
  params: Promise<{ id: string }>
}

// F2-10 + F2-11: one assembly as its owner or proxy holder sees it.
export default async function MiAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookie = (await cookies()).toString()

  let data: MyAssemblyModel | undefined
  let failure: unknown
  try {
    data = await createAssemblyRepo({ cookie }).getMine(id)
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
  return <MyAssemblyView data={data} />
}
