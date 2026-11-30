import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { RulesForm } from "@/components/rules/rules-form"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import type { CondominiumRulesModel } from "@/models/condominium-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"
import { randomUUID } from "node:crypto"

// Rules (reglamento) of the active condominium.
export default async function ReglamentoPage() {
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const userRepo = createUserRepo({ cookie })

  let rules: CondominiumRulesModel | undefined
  let failure: unknown
  try {
    const condominiumRepo = createCondominiumRepo({ cookie })
    rules = await condominiumRepo.getRules()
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
  if (!rules) return <AccessDeniedCard message={errorMessage(failure)} />

  const userInfo = await userRepo.refreshToken()
  return (
    <RulesForm
      key={randomUUID()}
      rules={rules}
      condominiumName={userInfo?.condominiumName ?? "la copropiedad"}
    />
  )
}
