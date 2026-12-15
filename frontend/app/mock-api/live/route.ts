import { IS_MOCK_MODE } from "@/lib/constants"
import { serveLiveSocket } from "@/mock-server/live-socket"
import { upgradeWebSocket } from "@vercel/functions"

// T-09 (D-036): live socket of the demo (/api/live is rewritten here).
// Vercel Functions keep WebSockets open on Fluid Compute up to the
// function's maximum duration; the socket closes itself a little before
// and the browser opens a new one. Outside Vercel (next dev) the upgrade
// is not available: the browser falls back to periodic queries.
export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Closes cleanly before the platform cuts the function. */
const SOCKET_LIFETIME_MS = (maxDuration - 15) * 1000

export async function GET(request: Request) {
  if (!IS_MOCK_MODE) return new Response(null, { status: 404 })
  const cookie = request.headers.get("cookie")
  try {
    return await upgradeWebSocket((socket) => {
      const end = serveLiveSocket(socket, cookie)
      const timer = setTimeout(
        () => socket.close(1012, "renew"),
        SOCKET_LIFETIME_MS
      )
      socket.on("close", () => {
        clearTimeout(timer)
        end()
      })
    })
  } catch {
    return new Response("WebSocket no disponible", { status: 426 })
  }
}
