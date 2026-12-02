import { LoadingSpinner } from "@/components/common/loading-spinner"

// Shown while a protected page loads its data on the server (menu
// navigation). The sidebar and header stay visible.
export default function ProtectedLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full flex-1 items-center justify-center py-16"
    >
      <LoadingSpinner label="Cargando…" />
    </div>
  )
}
