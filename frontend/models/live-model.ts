/**
 * T-09 (D-036): what the live socket says. Mirrors
 * backend/src/application/assembly/assembly-live.service.ts and
 * backend/src/infrastructure/api/live/live.gateway.ts.
 */
export type LiveTopic =
  | "assembly" // status or agenda item started/finished
  | "attendance" // desk registration, exit, return, device, confirmation
  | "presence" // presence check opened or closed
  | "voting" // voting opened or closed
  | "ballot" // a ballot was cast

export interface LiveChange {
  assemblyId: string
  topic: LiveTopic
  /** Attendee subjects (`user:<id>` / `doc:<document>`) it concerns. */
  subjects?: string[]
}

/** What a screen (session) or a pass (signed QR) listens to. */
export type LiveTarget = { assemblyId: string } | { pass: string }

export type LiveSubscribe = { type: "subscribe" } & LiveTarget

export type LiveMessage =
  | { type: "ready"; assemblyId: string }
  | { type: "change"; assemblyId: string; topic: LiveTopic }
  | { type: "denied" }
  | { type: "ping" }

/** Topics that every open pass must hear. */
const PASS_TOPICS: LiveTopic[] = ["assembly", "presence", "voting"]

/** Whether a pass of `subject` must read itself again after `change`. */
export function concernsPass(change: LiveChange, subject: string) {
  if (PASS_TOPICS.includes(change.topic)) return true
  const subjects = change.subjects ?? []
  return subjects.includes(subject)
}
