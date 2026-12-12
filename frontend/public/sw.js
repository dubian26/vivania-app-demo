// Service worker de Vivania (F2-12, D-008).
// - Archivos con hash de /_next/static e íconos: primero caché.
// - Páginas: siempre red; sin conexión muestra /offline.html.
// - /asistencia/<token> (pase QR público): red y copia local, para que el
//   QR abra en la entrada de la asamblea aunque no haya señal.
// - /api y /mock-api nunca se guardan: son datos privados por sesión.
const VERSION = "vivania-v1"
const STATIC_CACHE = `${VERSION}-static`
const PASS_CACHE = `${VERSION}-passes`
const OFFLINE_URL = "/offline.html"
const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
]

self.addEventListener("install", (event) => {
  const work = caches
    .open(STATIC_CACHE)
    .then((cache) => cache.addAll(PRECACHE))
    .then(() => self.skipWaiting())
  event.waitUntil(work)
})

self.addEventListener("activate", (event) => {
  const work = caches
    .keys()
    .then((keys) => {
      const old = keys.filter((key) => !key.startsWith(VERSION))
      return Promise.all(old.map((key) => caches.delete(key)))
    })
    .then(() => self.clients.claim())
  event.waitUntil(work)
})

function isCacheableAsset(url) {
  if (url.pathname.startsWith("/_next/static/")) return true
  if (url.pathname.startsWith("/icons/")) return true
  return false
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

async function networkWithOfflinePage(request) {
  try {
    return await fetch(request)
  } catch (error) {
    const cache = await caches.open(STATIC_CACHE)
    const offline = await cache.match(OFFLINE_URL)
    if (offline) return offline
    throw error
  }
}

async function networkThenPassCopy(request) {
  const cache = await caches.open(PASS_CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch {
    const cached = await cache.match(request)
    if (cached) return cached
    return networkWithOfflinePage(request)
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    if (url.pathname.startsWith("/asistencia/")) {
      event.respondWith(networkThenPassCopy(request))
      return
    }
    event.respondWith(networkWithOfflinePage(request))
    return
  }
  if (isCacheableAsset(url)) {
    event.respondWith(cacheFirst(request))
  }
})
