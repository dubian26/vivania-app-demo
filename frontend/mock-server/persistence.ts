import { takeLiveChanges } from "./live-queue"
import { MOCK_SEED_VERSION } from "./seed"
import { exportDb, importDb, resetDb, type MockDbSnapshot } from "./store"

// Shared persistence for demo mode on Upstash Redis (REST API, no SDK).
// Vercel may run several instances of the emulator at once, each with its
// own memory; Redis is the single source of truth between them.
//
// Variables: the Vercel Marketplace integration creates KV_REST_API_URL and
// KV_REST_API_TOKEN; a database created directly in Upstash gives
// UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Without them the
// store stays in memory (local development).

const REST_URL =
  process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const REST_TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN

export const KEY_PREFIX = `vivania:mock:seed-${MOCK_SEED_VERSION}`
const SNAPSHOT_KEY = `${KEY_PREFIX}:snapshot`
const VERSION_KEY = `${KEY_PREFIX}:version`
/** T-09 (D-036): append-only list of changes read by the live sockets. */
export const LIVE_KEY = `${KEY_PREFIX}:live`
const LIVE_TTL_SECONDS = 24 * 60 * 60

export const isPersistent = Boolean(REST_URL && REST_TOKEN)

type RedisCommand = (string | number)[]

interface RedisReply {
  result?: unknown
  error?: string
}

// Version of the snapshot currently loaded in this instance's memory.
// null = seed data never saved (or unknown after a failure).
const globalForSync = globalThis as typeof globalThis & {
  __vivaniaMockVersion?: number | null
  __vivaniaMockQueue?: Promise<unknown>
}

async function redisFetch(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(`${REST_URL}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${REST_TOKEN}` },
    body: JSON.stringify(body),
    cache: "no-store",
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(`Upstash ${response.status}`)
  return payload
}

export async function redis(command: RedisCommand): Promise<unknown> {
  const reply = (await redisFetch("", command)) as RedisReply
  if (reply.error) throw new Error(reply.error)
  return reply.result
}

/** Runs several commands atomically (MULTI/EXEC). */
export async function redisTransaction(commands: RedisCommand[]) {
  const replies = (await redisFetch("/multi-exec", commands)) as RedisReply[]
  const failed = replies.find((reply) => reply.error)
  if (failed) throw new Error(failed.error)
  return replies.map((reply) => reply.result)
}

/** Brings this instance's memory up to date with Redis when it changed. */
export async function syncFromRedis() {
  if (!isPersistent) return

  const rawVersion = await redis(["GET", VERSION_KEY])
  if (rawVersion === null) return

  const remoteVersion = Number(rawVersion)
  const localVersion = globalForSync.__vivaniaMockVersion ?? null
  if (localVersion === remoteVersion) return

  const raw = await redis(["GET", SNAPSHOT_KEY])
  if (typeof raw !== "string") return

  const snapshot = JSON.parse(raw) as MockDbSnapshot
  importDb(snapshot)
  globalForSync.__vivaniaMockVersion = remoteVersion
}

/** Saves this instance's memory to Redis after a successful write. */
export async function saveToRedis() {
  if (!isPersistent) return

  const snapshot = exportDb()
  const json = JSON.stringify(snapshot)
  const commands: RedisCommand[] = [
    ["SET", SNAPSHOT_KEY, json],
    ["INCR", VERSION_KEY],
  ]
  // The changes travel with the snapshot: a socket that hears one can
  // already read the new state.
  const changes = takeLiveChanges()
  if (changes.length > 0) {
    const entries = changes.map((change) => JSON.stringify(change))
    commands.push(["RPUSH", LIVE_KEY, ...entries])
    commands.push(["EXPIRE", LIVE_KEY, LIVE_TTL_SECONDS])
  }
  const [, newVersion] = await redisTransaction(commands)
  globalForSync.__vivaniaMockVersion = Number(newVersion)
}

/**
 * After a failed request memory may hold a half-applied change: drop it so
 * the next request reloads from Redis (or starts from the seed if Redis has
 * nothing yet). Without Redis memory is the only copy, so it is kept.
 */
export function discardLocalChanges() {
  if (!isPersistent) return

  resetDb()
  globalForSync.__vivaniaMockVersion = null
}

/**
 * Runs requests of this instance one at a time, so a request never reloads
 * the store while another one is halfway through a change.
 */
export function runExclusive<T>(work: () => Promise<T>): Promise<T> {
  const previous = globalForSync.__vivaniaMockQueue ?? Promise.resolve()
  const current = previous.then(work, work)
  globalForSync.__vivaniaMockQueue = current.catch(() => undefined)
  return current
}
