import manifest from "@/app/manifest"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { beforeAll, describe, expect, it } from "vitest"

import {
  dismissBanner,
  getInstallMode,
  isBannerDismissed,
  isIos,
  markInstalled,
  promptInstall,
  setDeferredPrompt,
  type InstallPromptEvent,
} from "@/lib/pwa-install"

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) " +
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148"
const IPAD_DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/18.1 Safari/605.1.15"
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"

// jsdom no trae matchMedia: el navegador de prueba nunca está instalado.
beforeAll(() => {
  window.matchMedia = (query: string) =>
    ({ matches: false, media: query }) as MediaQueryList
})

function fakePrompt(outcome: "accepted" | "dismissed") {
  const event = new Event("beforeinstallprompt") as InstallPromptEvent
  event.prompt = async () => undefined
  event.userChoice = Promise.resolve({ outcome })
  return event
}

describe("isIos", () => {
  it("reconoce iPhone y el iPad que se presenta como Mac", () => {
    expect(isIos(IPHONE, 5)).toBe(true)
    expect(isIos(IPAD_DESKTOP, 5)).toBe(true)
  })

  it("no confunde un Mac sin pantalla táctil ni Android", () => {
    expect(isIos(IPAD_DESKTOP, 0)).toBe(false)
    expect(isIos(ANDROID, 5)).toBe(false)
  })
})

describe("modo de instalación", () => {
  it("usa el aviso del navegador y sabe cuando ya se instaló", async () => {
    expect(getInstallMode()).toBe("manual")
    expect(await promptInstall()).toBe(false)

    setDeferredPrompt(fakePrompt("dismissed"))
    expect(getInstallMode()).toBe("prompt")
    expect(await promptInstall()).toBe(true)
    expect(getInstallMode()).toBe("manual")

    setDeferredPrompt(fakePrompt("accepted"))
    await promptInstall()
    expect(getInstallMode()).toBe("installed")
    markInstalled()
    expect(getInstallMode()).toBe("installed")
  })

  it("recuerda que se cerró la invitación", () => {
    window.localStorage.clear()
    expect(isBannerDismissed()).toBe(false)
    dismissBanner()
    expect(isBannerDismissed()).toBe(true)
  })
})

describe("manifest", () => {
  it("es instalable y sus íconos existen", () => {
    const data = manifest()
    expect(data.display).toBe("standalone")
    expect(data.start_url).toBe("/dashboard")
    const sizes = data.icons?.map((icon) => icon.sizes)
    expect(sizes).toContain("192x192")
    expect(sizes).toContain("512x512")
    const purposes = data.icons?.map((icon) => icon.purpose)
    expect(purposes).toContain("maskable")
    for (const icon of data.icons ?? []) {
      const file = join(process.cwd(), "public", icon.src)
      expect(existsSync(file)).toBe(true)
    }
  })
})
