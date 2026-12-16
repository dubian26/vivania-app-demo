"use client"

import {
  CONDUCT_VIEW_COOKIE,
  CONDUCT_VIEW_MAX_AGE,
  type ConductView,
} from "@/lib/conduct-view"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

interface ConductViewState {
  view: ConductView
  simple: boolean
  setView: (view: ConductView) => void
}

const ConductViewContext = createContext<ConductViewState | null>(null)

const DETAILED: ConductViewState = {
  view: "detailed",
  simple: false,
  setView: () => undefined,
}

/**
 * D-037: how much text «Conducir» shows. The choice lives in a cookie so
 * the server renders it right away (no flash) and every device keeps its
 * own.
 */
export function ConductViewProvider({
  initial,
  children,
}: {
  initial: ConductView
  children: ReactNode
}) {
  const [view, setState] = useState<ConductView>(initial)

  const setView = useCallback((next: ConductView) => {
    setState(next)
    document.cookie =
      `${CONDUCT_VIEW_COOKIE}=${next}; path=/; ` +
      `max-age=${CONDUCT_VIEW_MAX_AGE}; samesite=lax`
  }, [])

  const value = useMemo(
    () => ({ view, simple: view === "simple", setView }),
    [view, setView]
  )
  return (
    <ConductViewContext.Provider value={value}>
      {children}
    </ConductViewContext.Provider>
  )
}

// Outside «Conducir» (desk, projection, tests) the detailed view applies.
export function useConductView(): ConductViewState {
  return useContext(ConductViewContext) ?? DETAILED
}

// Shows its children only in the detailed view.
export function DetailedOnly({ children }: { children: ReactNode }) {
  return useConductView().simple ? null : children
}
