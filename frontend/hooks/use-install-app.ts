"use client"

import {
  getInstallMode,
  getServerInstallMode,
  promptInstall,
  subscribeInstall,
} from "@/lib/pwa-install"

import { useCallback, useState, useSyncExternalStore } from "react"

// Instalar la PWA (F2-12): con el aviso del navegador (Chrome, Edge,
// Android) abre el diálogo nativo; en iPhone/iPad y en los demás abre
// las instrucciones (helpOpen).
export function useInstallApp() {
  const mode = useSyncExternalStore(
    subscribeInstall,
    getInstallMode,
    getServerInstallMode
  )
  const [helpOpen, setHelpOpen] = useState(false)

  const install = useCallback(async () => {
    const prompted = await promptInstall()
    if (!prompted) setHelpOpen(true)
  }, [])

  return {
    mode,
    canInstall: mode !== "installed",
    install,
    helpOpen,
    setHelpOpen,
  }
}
