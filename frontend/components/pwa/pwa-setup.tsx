"use client"

import {
  markInstalled,
  setDeferredPrompt,
  type InstallPromptEvent,
} from "@/lib/pwa-install"

import { useEffect } from "react"

// Registra el service worker (solo en producción: en desarrollo cachearía
// los chunks de next dev) y guarda el aviso de instalación del navegador.
export function PwaSetup() {
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as InstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall)
    window.addEventListener("appinstalled", markInstalled)

    const canRegister = "serviceWorker" in navigator
    const isProduction = process.env.NODE_ENV === "production"
    if (canRegister && isProduction) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => undefined)
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall)
      window.removeEventListener("appinstalled", markInstalled)
    }
  }, [])

  return null
}
