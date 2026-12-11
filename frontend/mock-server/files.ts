import { isPersistent, KEY_PREFIX, redis } from "./persistence"

// File storage of demo mode (F2-07, F2-08). With Upstash Redis the files
// live there (base64, outside the store snapshot) so every Vercel
// instance can read them; without Redis they stay in memory.

export interface MockFile {
  data: Uint8Array
  contentType: string
}

// Upstash takes requests of up to ~10 MB, so a file is saved in
// segments of 1 MB (base64 grows it by a third).
const SEGMENT_BYTES = 1024 * 1024

const globalForFiles = globalThis as typeof globalThis & {
  __vivaniaMockFiles?: Map<string, MockFile>
}
const memory = () => (globalForFiles.__vivaniaMockFiles ??= new Map())
const redisKey = (key: string) => `${KEY_PREFIX}:file:${key}`

export async function putFile(key: string, file: MockFile) {
  if (!isPersistent) {
    memory().set(key, file)
    return
  }
  await deleteFile(key)
  const segments = Math.max(1, Math.ceil(file.data.length / SEGMENT_BYTES))
  for (let i = 0; i < segments; i++) {
    const part = file.data.subarray(i * SEGMENT_BYTES, (i + 1) * SEGMENT_BYTES)
    const data = Buffer.from(part).toString("base64")
    await redis(["SET", `${redisKey(key)}:${i}`, data])
  }
  const head = JSON.stringify({ contentType: file.contentType, segments })
  await redis(["SET", redisKey(key), head])
}

export async function getFile(key: string): Promise<MockFile | null> {
  if (!isPersistent) return memory().get(key) ?? null
  const raw = await redis(["GET", redisKey(key)])
  if (typeof raw !== "string") return null
  const head = JSON.parse(raw) as { contentType: string; segments: number }
  const parts: Buffer[] = []
  for (let i = 0; i < head.segments; i++) {
    const data = await redis(["GET", `${redisKey(key)}:${i}`])
    if (typeof data !== "string") return null
    parts.push(Buffer.from(data, "base64"))
  }
  return {
    data: new Uint8Array(Buffer.concat(parts)),
    contentType: head.contentType,
  }
}

export async function deleteFile(key: string) {
  if (!isPersistent) {
    memory().delete(key)
    return
  }
  const raw = await redis(["GET", redisKey(key)])
  if (typeof raw !== "string") return
  const { segments } = JSON.parse(raw) as { segments: number }
  const keys = Array.from(
    { length: segments },
    (_, i) => `${redisKey(key)}:${i}`
  )
  await redis(["DEL", redisKey(key), ...keys])
}
