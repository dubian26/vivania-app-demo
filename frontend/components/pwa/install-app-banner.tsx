"use client"

import {
  dismissBanner,
  isBannerDismissed,
  isBannerDismissedOnServer,
  subscribeInstall,
} from "@/lib/pwa-install"

import { InstallAppDialog } from "@/components/pwa/install-app-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useInstallApp } from "@/hooks/use-install-app"
import { Smartphone, X } from "lucide-react"
import { useSyncExternalStore } from "react"

const BANNER_TEXT =
  "Instala Vivania en tu celular y abre tu código QR con un toque el día " +
  "de la asamblea."

// F2-12: invitación a instalar en "Mis asambleas". Solo aparece cuando el
// navegador permite instalar (aviso nativo o iPhone/iPad) y no se cerró.
export function InstallAppBanner() {
  const { mode, install, helpOpen, setHelpOpen } = useInstallApp()
  const dismissed = useSyncExternalStore(
    subscribeInstall,
    isBannerDismissed,
    isBannerDismissedOnServer
  )

  const offered = mode === "prompt" || mode === "ios"
  return (
    <>
      {offered && !dismissed && (
        <Card className="flex flex-row items-center gap-3 p-3">
          <Smartphone
            className="size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="flex-1 text-sm">{BANNER_TEXT}</p>
          <Button size="sm" onClick={install}>
            Instalar
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="No mostrar de nuevo"
            onClick={dismissBanner}
          >
            <X />
          </Button>
        </Card>
      )}
      <InstallAppDialog
        open={helpOpen}
        mode={mode}
        onOpenChange={setHelpOpen}
      />
    </>
  )
}
