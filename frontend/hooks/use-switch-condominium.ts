import { useAsync } from "@/hooks/use-async"
import { createUserRepo } from "@/repositories/user-repository"
import { useRouter } from "next/navigation"
import { useCallback, useState, useTransition } from "react"

/**
 * Changes the active condominium. The backend re-issues the auth cookies,
 * then the router refresh re-renders the server components (menu,
 * permissions and condominium-scoped data) with the new tenant. The
 * refresh runs in a transition, so `switchingTo` stays set (spinner) until
 * the new data is on screen, not only until the switch request ends.
 */
export function useSwitchCondominium() {
  const router = useRouter()
  const { run } = useAsync()
  const [requestedId, setRequestedId] = useState<string | null>(null)
  const [refreshingId, setRefreshingId] = useState<string | null>(null)
  const [isRefreshing, startTransition] = useTransition()

  const switchTo = useCallback(
    async (condominiumId: string) => {
      setRequestedId(condominiumId)
      try {
        const userRepo = createUserRepo()
        const request = userRepo.switchCondominium(condominiumId)
        const userInfo = await run(request)
        if (userInfo) {
          setRefreshingId(condominiumId)
          startTransition(() => router.refresh())
        }
        return Boolean(userInfo)
      } finally {
        setRequestedId(null)
      }
    },
    [router, run]
  )

  const pendingRefreshId = isRefreshing ? refreshingId : null
  const switchingTo = requestedId ?? pendingRefreshId
  return { switchTo, switchingTo, switching: switchingTo !== null }
}
