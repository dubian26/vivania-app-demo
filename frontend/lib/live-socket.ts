import type { LiveMessage, LiveTarget, LiveTopic } from "@/models/live-model"

/** Path of the live socket (proxied to NestJS, or the demo route). */
export const LIVE_PATH = "/api/live"
/** The server pings every 25 s: silence for longer means a dead socket. */
export const LIVE_SILENCE_MS = 60_000
const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 30_000

export interface LiveHandlers {
  /** Something changed (`ready` right after subscribing). */
  onChange: (topic: LiveTopic | "ready") => void
  /** The socket is subscribed (true) or not (false). */
  onLive: (live: boolean) => void
}

function liveUrl() {
  const scheme = window.location.protocol === "https:" ? "wss" : "ws"
  return `${scheme}://${window.location.host}${LIVE_PATH}`
}

/**
 * T-09 (D-036): keeps one WebSocket subscribed to an assembly (screen,
 * with the session cookie) or to a pass (signed QR). It reopens with a
 * growing wait when it closes; when the server refuses the subscription
 * it gives up and the caller keeps polling. Returns the function that
 * closes it.
 */
export function connectLive(target: LiveTarget, handlers: LiveHandlers) {
  if (typeof WebSocket === "undefined") {
    handlers.onLive(false)
    return () => undefined
  }
  let socket: WebSocket | null = null
  let stopped = false
  let retryMs = FIRST_RETRY_MS
  let retry: ReturnType<typeof setTimeout> | null = null
  let watchdog: ReturnType<typeof setTimeout> | null = null

  const watch = () => {
    if (watchdog) clearTimeout(watchdog)
    watchdog = setTimeout(() => socket?.close(), LIVE_SILENCE_MS)
  }

  const open = () => {
    if (stopped) return
    const current = new WebSocket(liveUrl())
    socket = current
    current.onopen = () => {
      watch()
      current.send(JSON.stringify({ type: "subscribe", ...target }))
    }
    current.onmessage = (event) => {
      watch()
      let message: LiveMessage
      try {
        message = JSON.parse(String(event.data)) as LiveMessage
      } catch {
        return
      }
      switch (message.type) {
        case "ready":
          retryMs = FIRST_RETRY_MS
          handlers.onLive(true)
          handlers.onChange("ready")
          break
        case "change":
          handlers.onChange(message.topic)
          break
        case "denied":
          stopped = true
          current.close()
          break
      }
    }
    current.onclose = () => {
      if (watchdog) clearTimeout(watchdog)
      if (socket !== current) return
      socket = null
      handlers.onLive(false)
      if (stopped) return
      retry = setTimeout(open, retryMs)
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
    }
  }

  open()
  return () => {
    stopped = true
    if (retry) clearTimeout(retry)
    if (watchdog) clearTimeout(watchdog)
    const current = socket
    socket = null
    current?.close()
  }
}
