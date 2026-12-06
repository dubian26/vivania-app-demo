import { render } from "@testing-library/react"
import type { ReactElement } from "react"
import { vi } from "vitest"
import { AppContext } from "@/contexts/app-context"

/**
 * Renders a component inside the alert context (as AppProvider does) and
 * returns the spies for its toasts.
 */
export function renderWithApp(ui: ReactElement) {
  const showError = vi.fn()
  const showMessage = vi.fn()
  const value = { showError, showMessage }

  const view = render(
    <AppContext.Provider value={value}>{ui}</AppContext.Provider>
  )
  return { ...view, showError, showMessage }
}
