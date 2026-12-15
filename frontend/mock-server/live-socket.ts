import {
  concernsPass,
  type LiveMessage,
  type LiveSubscribe,
} from "@/models/live-model"
import { onLiveChange } from "./live"
import { handleMockRequest } from "./router"
import { verifyAssemblyPass } from "./token"

/** Keeps proxies from closing an idle socket; the client expects it. */
export const LIVE_PING_MS = 25_000

/** What the demo socket needs from a `ws` WebSocket. */
export interface LiveSocket {
  readonly readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
  on(event: "message", listener: (data: unknown) => void): unknown
  on(event: "close" | "error", listener: () => void): unknown
}

const OPEN = 1

function parse(data: unknown): LiveSubscribe | null {
  try {
    const text = String(data)
    const value = JSON.parse(text) as Record<string, unknown>
    if (value.type !== "subscribe") return null
    if (typeof value.assemblyId === "string") {
      return { type: "subscribe", assemblyId: value.assemblyId }
    }
    if (typeof value.pass === "string") {
      return { type: "subscribe", pass: value.pass }
    }
    return null
  } catch {
    return null
  }
}

/** A screen needs the same access as GET /assemblies/:id/quorum. */
async function canWatch(assemblyId: string, cookie: string | null) {
  const id = encodeURIComponent(assemblyId)
  const request = new Request(`http://mock/assemblies/${id}/quorum`, {
    headers: cookie ? { cookie } : {},
  })
  const response = await handleMockRequest(request)
  return response.ok
}

/**
 * T-09 (D-036): the demo side of the live socket, same protocol as the
 * NestJS `LiveGateway`. A screen subscribes to an assembly with its
 * session; a pass with its signed QR and only hears what concerns it.
 */
export function serveLiveSocket(socket: LiveSocket, cookie: string | null) {
  let stop: (() => void) | null = null

  const send = (message: LiveMessage) => {
    if (socket.readyState === OPEN) socket.send(JSON.stringify(message))
  }

  const subscribe = async (message: LiveSubscribe) => {
    stop?.()
    stop = null
    let assemblyId: string
    let subject: string | null = null
    if ("pass" in message) {
      const pass = await verifyAssemblyPass(message.pass)
      if (!pass) return send({ type: "denied" })
      assemblyId = pass.assemblyId
      subject = pass.subject
    } else {
      assemblyId = message.assemblyId
      if (!(await canWatch(assemblyId, cookie))) {
        return send({ type: "denied" })
      }
    }
    stop = onLiveChange((change) => {
      if (change.assemblyId !== assemblyId) return
      if (subject && !concernsPass(change, subject)) return
      send({ type: "change", assemblyId, topic: change.topic })
    })
    send({ type: "ready", assemblyId })
  }

  const ping = setInterval(() => send({ type: "ping" }), LIVE_PING_MS)
  const end = () => {
    clearInterval(ping)
    stop?.()
    stop = null
  }

  socket.on("message", (data) => {
    const message = parse(data)
    if (message) void subscribe(message)
  })
  socket.on("close", end)
  socket.on("error", end)
  return end
}
