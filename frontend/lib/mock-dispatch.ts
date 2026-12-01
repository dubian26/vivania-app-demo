// Demo mode on the server. Browser writes land in the /mock-api route
// handler; on Vercel that function may run in a different instance than the
// page, each with its own in-memory store. Reading through the same route
// over HTTP keeps reads and writes on one store.

const MOCK_API_PREFIX = "/mock-api"
// Header Vercel accepts to skip Deployment Protection on preview URLs. The
// secret is exposed automatically when "Protection Bypass for Automation"
// is enabled in the project.
const BYPASS_HEADER = "x-vercel-protection-bypass"
const BYPASS_SECRET = process.env.VERCEL_AUTOMATION_BYPASS_SECRET

/** Origin of the current request, or null outside a request scope. */
async function requestOrigin(): Promise<string | null> {
  try {
    // Dynamic import: this module is also reachable from client components.
    const { headers } = await import("next/headers")
    const incoming = await headers()
    const forwardedHost = incoming.get("x-forwarded-host")
    const host = forwardedHost ?? incoming.get("host")
    if (!host) return null

    const isLocal = host.startsWith("localhost") || host.startsWith("127.")
    const defaultProto = isLocal ? "http" : "https"
    const forwardedProto = incoming.get("x-forwarded-proto")
    const proto = forwardedProto ?? defaultProto
    return `${proto}://${host}`
  } catch {
    return null
  }
}

/** True when Vercel (not the emulator) answered, e.g. deployment protection. */
function isPlatformRejection(response: Response) {
  const rejected = response.status === 401 || response.status === 403
  if (!rejected) return false

  const contentType = response.headers.get("content-type") ?? ""
  return !contentType.includes("application/json")
}

async function dispatchInProcess(url: string, init: RequestInit) {
  const { handleMockRequest } = await import("@/mock-server/router")
  const { method, headers: initHeaders, body } = init
  const request = new Request(url, { method, headers: initHeaders, body })
  return handleMockRequest(request)
}

/**
 * Sends a backend call to the emulator. `url` is the would-be backend URL
 * (BACKEND_URL + path); only its path and query are used.
 */
export async function dispatchMock(
  url: string,
  init: RequestInit
): Promise<Response> {
  const origin = await requestOrigin()
  if (!origin) return dispatchInProcess(url, init)

  const backendUrl = new URL(url)
  const path = backendUrl.pathname + backendUrl.search
  const target = `${origin}${MOCK_API_PREFIX}${path}`

  const requestHeaders = new Headers(init.headers)
  if (BYPASS_SECRET) requestHeaders.set(BYPASS_HEADER, BYPASS_SECRET)

  const response = await fetch(target, {
    ...init,
    headers: requestHeaders,
    cache: "no-store",
  })
  if (!isPlatformRejection(response)) return response

  // Protected preview without a bypass: fall back to this instance's store
  // so the page still renders (it may not show writes from other instances).
  console.warn("[mock] /mock-api blocked by the platform, using in-process")
  return dispatchInProcess(url, init)
}
