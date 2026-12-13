// Estado de instalación de la PWA (F2-12). El evento beforeinstallprompt
// llega una sola vez y a veces antes de montar el menú, así que se guarda
// aquí desde PwaSetup y los componentes lo leen con useSyncExternalStore.

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export type InstallMode = "installed" | "prompt" | "ios" | "manual"

let deferredPrompt: InstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setDeferredPrompt(event: InstallPromptEvent | null) {
  deferredPrompt = event
  notify()
}

export function markInstalled() {
  installed = true
  deferredPrompt = null
  notify()
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false
  const media = window.matchMedia("(display-mode: standalone)")
  if (media.matches) return true
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true
}

export function isIos(userAgent: string, touchPoints: number): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true
  // iPadOS se presenta como Mac de escritorio pero con pantalla táctil.
  const looksLikeMac = userAgent.includes("Macintosh")
  return looksLikeMac && touchPoints > 1
}

export function getInstallMode(): InstallMode {
  if (installed || isStandalone()) return "installed"
  if (deferredPrompt) return "prompt"
  const nav = window.navigator
  if (isIos(nav.userAgent, nav.maxTouchPoints)) return "ios"
  return "manual"
}

export function getServerInstallMode(): InstallMode {
  return "installed"
}

// Abre el diálogo nativo de instalación. Devuelve false si no hay evento.
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt
  if (!event) return false
  await event.prompt()
  const choice = await event.userChoice
  setDeferredPrompt(null)
  if (choice.outcome === "accepted") markInstalled()
  return true
}

// Invitación de "Mis asambleas": se cierra una vez por navegador.
const BANNER_DISMISSED_KEY = "vivania.install-banner.dismissed"

export function isBannerDismissed(): boolean {
  const stored = window.localStorage.getItem(BANNER_DISMISSED_KEY)
  return stored === "1"
}

export function isBannerDismissedOnServer(): boolean {
  return true
}

export function dismissBanner() {
  window.localStorage.setItem(BANNER_DISMISSED_KEY, "1")
  notify()
}
