// F3-13 (D-032): random key of this browser. The server keeps only its
// hash, bound to the pass of each assembly on the first use after the
// desk registration.
const DEVICE_KEY = "vivania.device-key"
// The pass used on this phone for each assembly, so the link of the room
// QR, opened with the phone camera, knows who confirms.
const PASS_KEY = "vivania.passes"

const randomKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

export function deviceKey(): string {
  const saved = localStorage.getItem(DEVICE_KEY)
  if (saved && saved.length >= 16) return saved
  const key = randomKey()
  localStorage.setItem(DEVICE_KEY, key)
  return key
}

export interface SavedPass {
  token: string
  // Page where the pass is shown, to go back after confirming.
  returnTo: string
}

const readPasses = (): Record<string, SavedPass> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PASS_KEY) ?? "{}")
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function savePass(assemblyId: string, pass: SavedPass) {
  const passes = readPasses()
  passes[assemblyId] = pass
  localStorage.setItem(PASS_KEY, JSON.stringify(passes))
}

export function savedPass(assemblyId: string): SavedPass | null {
  const pass = readPasses()[assemblyId]
  return pass && typeof pass.token === "string" ? pass : null
}
