import type { LiveChange } from "@/models/live-model"
import { isPersistent, LIVE_KEY, redis } from "./persistence"

// T-09 (D-036): delivers the changes of the demo to the live sockets of
// this instance. Vercel runs the emulator and the sockets in different
// instances, so with Upstash the changes travel in a Redis list (saved
// with each snapshot) that one reader per instance checks every second
// while it has sockets open. One cheap LLEN per instance replaces one
// request per phone every 4 s. Without Redis (local dev) they go in
// memory.

/** How often an instance with open sockets looks for new changes. */
export const LIVE_READ_MS = 1000

type Listener = (change: LiveChange) => void

interface Hub {
  listeners: Set<Listener>
  timer: ReturnType<typeof setInterval> | null
  /** Entries of the Redis list already delivered (null = not started). */
  cursor: number | null
  reading: boolean
}

const globalForLive = globalThis as typeof globalThis & {
  __vivaniaLiveHub?: Hub
}

const hub = (): Hub =>
  (globalForLive.__vivaniaLiveHub ??= {
    listeners: new Set(),
    timer: null,
    cursor: null,
    reading: false,
  })

function deliver(changes: LiveChange[]) {
  const { listeners } = hub()
  for (const change of changes) {
    for (const listener of listeners) listener(change)
  }
}

/** In-memory mode: the router hands the changes of each request here. */
export function publishLocal(changes: LiveChange[]) {
  if (changes.length > 0) deliver(changes)
}

function parseEntries(raw: unknown): LiveChange[] {
  if (!Array.isArray(raw)) return []
  const changes: LiveChange[] = []
  for (const entry of raw) {
    if (typeof entry !== "string") continue
    try {
      changes.push(JSON.parse(entry) as LiveChange)
    } catch {
      // A broken entry is skipped; the next ones still count.
    }
  }
  return changes
}

/** Reads the entries added to the Redis list since the last read. */
export async function readNewChanges() {
  const state = hub()
  if (state.reading) return
  state.reading = true
  try {
    const length = Number(await redis(["LLEN", LIVE_KEY]))
    // First read, or the list expired: start from its end.
    if (state.cursor === null || length < state.cursor) {
      state.cursor = length
      return
    }
    if (length === state.cursor) return
    const raw = await redis(["LRANGE", LIVE_KEY, state.cursor, length - 1])
    state.cursor = length
    deliver(parseEntries(raw))
  } catch (error) {
    console.error("[mock-api] live", error)
  } finally {
    state.reading = false
  }
}

function start() {
  const state = hub()
  if (!isPersistent || state.timer) return
  void readNewChanges()
  state.timer = setInterval(() => void readNewChanges(), LIVE_READ_MS)
}

function stop() {
  const state = hub()
  if (state.listeners.size > 0 || !state.timer) return
  clearInterval(state.timer)
  state.timer = null
  state.cursor = null
}

/** Listens to every change; returns the function that stops it. */
export function onLiveChange(listener: Listener) {
  hub().listeners.add(listener)
  start()
  return () => {
    hub().listeners.delete(listener)
    stop()
  }
}
