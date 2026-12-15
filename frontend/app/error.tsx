"use client"

import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { startTransition, useEffect } from "react"

interface Props {
  error: Error & { digest?: string }
  reset: () => void
}

// The page could not load (no connection, the server failed for a moment).
// The session is kept: only a rejected refresh token sends to /login.
export default function AppError({ error, reset }: Props) {
  const router = useRouter()

  useEffect(() => {
    console.error(error)
  }, [error])

  const retry = () =>
    startTransition(() => {
      router.refresh()
      reset()
    })

  return (
    <main
      className={
        "flex min-h-svh flex-col items-center justify-center gap-4 p-6 " +
        "text-center"
      }
    >
      <h1 className="text-xl font-semibold">No se pudo cargar la página</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        Puede ser la conexión o una falla momentánea del servidor. Tu sesión
        sigue abierta.
      </p>
      <Button onClick={retry}>Reintentar</Button>
    </main>
  )
}
