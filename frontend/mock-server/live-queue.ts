import type { LiveChange, LiveTopic } from "@/models/live-model"

// T-09 (D-036): changes of the request in course. The router saves them
// with the snapshot after a successful request, or drops them.
const globalForLive = globalThis as typeof globalThis & {
  __vivaniaLivePending?: LiveChange[]
}

const pending = () => (globalForLive.__vivaniaLivePending ??= [])

/** Tells the open screens and passes of an assembly what changed. */
export function liveChange(
  assemblyId: string,
  topic: LiveTopic,
  subjects?: string[]
) {
  pending().push({ assemblyId, topic, ...(subjects && { subjects }) })
}

export const hasLiveChanges = () => pending().length > 0

/** The changes of the request, emptying the queue. */
export function takeLiveChanges(): LiveChange[] {
  const list = pending()
  return list.splice(0, list.length)
}
