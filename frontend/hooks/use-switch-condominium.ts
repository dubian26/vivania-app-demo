import { useAsync } from "@/hooks/use-async"
import { createUserRepo } from "@/repositories/user-repository"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"

/**
 * Changes the active condominium. The backend re-issues the auth cookies,
 * then the router refresh re-renders the server components (menu,
 * permissions and condominium-scoped data) with the new tenant.
 */
export function useSwitchCondominium() {
  const router = useRouter()
  const { run } = useAsync()
  const [switchingTo, setSwitchingTo] = useState<string | null>(null)

  const switchTo = useCallback(
    async (condominiumId: string) => {
      setSwitchingTo(condominiumId)
      try {
        const userInfo = await run(
          createUserRepo().switchCondominium(condominiumId)
        )
        if (userInfo) router.refresh()
        return Boolean(userInfo)
      } finally {
        setSwitchingTo(null)
      }
    },
    [router, run]
  )

  return { switchTo, switchingTo, switching: switchingTo !== null }
}
