import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { MyUnitsView } from "@/components/my-units/my-units-view"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import type { MyUnitsModel } from "@/models/unit-model"
import { createUnitRepo } from "@/repositories/unit-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"

// F1-14: units of the current user in the active condominium.
export default async function MisUnidadesPage() {
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const userRepo = createUserRepo({ cookie })

  let data: MyUnitsModel | undefined
  let failure: unknown
  try {
    const unitRepo = createUnitRepo({ cookie })
    data = await unitRepo.mine()
  } catch (error) {
    failure = error
  }

  if (isCondominiumNotSelected(failure)) {
    return (
      <SelectCondominiumCard
        condominiums={await userRepo.listMyCondominiums()}
      />
    )
  }
  if (!data) return <AccessDeniedCard message={errorMessage(failure)} />

  const userInfo = await userRepo.refreshToken()
  return <MyUnitsView data={data} firstName={userInfo?.firstName} />
}
