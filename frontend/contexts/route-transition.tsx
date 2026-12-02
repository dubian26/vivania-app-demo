"use client"

import { useRouter } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useTransition,
  type ReactNode,
} from "react"

interface RouteTransition {
  isPending: boolean
  replace: (href: string) => void
  refresh: () => void
}

const RouteTransitionContext = createContext<RouteTransition | null>(null)

/**
 * Shares one React transition for the router calls that re-render the
 * current server page (filters in the URL, refresh after saving), so any
 * component can show that the page is reloading its data.
 */
export function RouteTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const replace = useCallback(
    (href: string) => {
      startTransition(() => router.replace(href, { scroll: false }))
    },
    [router]
  )

  const refresh = useCallback(() => {
    startTransition(() => router.refresh())
  }, [router])

  const value = useMemo(
    () => ({ isPending, replace, refresh }),
    [isPending, replace, refresh]
  )

  return (
    <RouteTransitionContext.Provider value={value}>
      {children}
    </RouteTransitionContext.Provider>
  )
}

// Outside the provider it falls back to the plain router (no indicator).
export function useRouteTransition(): RouteTransition {
  const context = useContext(RouteTransitionContext)
  const router = useRouter()
  if (context) return context

  return {
    isPending: false,
    replace: (href) => router.replace(href, { scroll: false }),
    refresh: () => router.refresh(),
  }
}
