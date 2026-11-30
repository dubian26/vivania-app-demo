import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

/**
 * Server-side search: debounces the input and reflects it in the `search`
 * query param (keeping the other params) so the server component refetches.
 */
export function useDebouncedSearch(search: string, delay = 400) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [term, setTerm] = useState(search)

  useEffect(() => {
    if (term.trim() === search) return

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (term.trim()) params.set("search", term.trim())
      else params.delete("search")
      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      })
    }, delay)

    return () => clearTimeout(timeout)
  }, [term, search, pathname, router, searchParams, delay])

  return [term, setTerm] as const
}
