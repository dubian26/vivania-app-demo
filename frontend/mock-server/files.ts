import { isPersistent, KEY_PREFIX, redis } from "./persistence"

// File storage of demo mode (F2-07, F2-08). With Upstash Redis the files
// live there (base64, outside the store snapshot) so every Vercel
// instance can read them; without Redis they stay in memory.

export interface MockFile {
  data: Uint8Array
  contentType: string
}

// Vercel functions accept bodies of about 4.5 MB.
export const MOCK_MAX_UPLOAD_BYTES = 4 * 1024 * 1024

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
  const value = JSON.stringify({
    contentType: file.contentType,
    data: Buffer.from(file.data).toString("base64"),
  })
  await redis(["SET", redisKey(key), value])
}

export async function getFile(key: string): Promise<MockFile | null> {
  if (!isPersistent) return memory().get(key) ?? null
  const raw = await redis(["GET", redisKey(key)])
  if (typeof raw !== "string") return null
  const parsed = JSON.parse(raw) as { contentType: string; data: string }
  const data = new Uint8Array(Buffer.from(parsed.data, "base64"))
  return { data, contentType: parsed.contentType }
}

export async function deleteFile(key: string) {
  if (!isPersistent) {
    memory().delete(key)
    return
  }
  await redis(["DEL", redisKey(key)])
}
