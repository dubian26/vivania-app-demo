import { useRouteTransition } from "@/contexts/route-transition"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

/**
 * Server-side search: debounces the input and reflects it in the `search`
 * query param (keeping the other params) so the server component refetches.
 * The navigation runs in the shared route transition, so `PendingRegion`
 * shows the loading indicator until the new results arrive.
 */
export function useDebouncedSearch(search: string, delay = 400) {
  const { replace } = useRouteTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [term, setTerm] = useState(search)

  useEffect(() => {
    const trimmed = term.trim()
    if (trimmed === search) return

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (trimmed) params.set("search", trimmed)
      else params.delete("search")
      const query = params.toString()
      replace(query ? `${pathname}?${query}` : pathname)
    }, delay)

    return () => clearTimeout(timeout)
  }, [term, search, pathname, replace, searchParams, delay])

  return [term, setTerm] as const
}
