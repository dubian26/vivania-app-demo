import type {
  AssemblyAuditModel,
  AuditDetail,
  AuditKind,
  AuditValue,
} from "@/models/audit-model"

import type { AttendeeUnitModel } from "@/models/desk-model"
import { createHash } from "node:crypto"
import { db } from "./store"

// F4-04 (D-039): append-only audit trail of an assembly, chained by
// hashes exactly like the backend (domain/assembly/audit.ts), so the same
// data gives the same hashes. Nothing in the emulator edits or removes an
// entry.

export interface MockAuditEntry {
  id: string
  assemblyId: string
  seq: number
  kind: AuditKind
  at: string
  actorId: string | null
  actorName: string
  attendeeId: string | null
  attendeeName: string | null
  deviceHash: string | null
  userAgent: string | null
  detail: AuditDetail
  prevHash: string
  hash: string
}

export const SYSTEM_ACTOR = "Sistema"

const sha256 = (text: string) =>
  createHash("sha256").update(text, "utf8").digest("hex")

export const genesisHash = (assemblyId: string) =>
  sha256(`vivania:audit:${assemblyId}`)

export function canonicalJson(value: AuditValue): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value)
    keys.sort()
    const present = keys.filter((key) => value[key] !== undefined)
    const pairs = present.map(
      (key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`
    )
    return `{${pairs.join(",")}}`
  }
  return JSON.stringify(value)
}

function auditHash(entry: Omit<MockAuditEntry, "id" | "hash">): string {
  return sha256(
    canonicalJson([
      entry.assemblyId,
      entry.seq,
      entry.kind,
      new Date(entry.at).toISOString(),
      entry.actorId,
      entry.actorName,
      entry.attendeeId,
      entry.attendeeName,
      entry.deviceHash,
      entry.userAgent,
      entry.detail,
      entry.prevHash,
    ])
  )
}

// Browser of the request being handled. The emulator runs one request at
// a time per instance, so the router sets it before each route.
const globalForAudit = globalThis as typeof globalThis & {
  __vivaniaMockUserAgent?: string | null
}

export function setRequestUserAgent(header: string | null) {
  globalForAudit.__vivaniaMockUserAgent = header ? header.slice(0, 300) : null
}

export interface AuditActor {
  id: string | null
  name: string
}

export const userActor = (user: {
  id: string
  firstName: string
  lastName: string
  email?: string
}): AuditActor => {
  const name = `${user.firstName} ${user.lastName}`.trim()
  return { id: user.id, name: name || user.email || "" }
}

export const attendeeActor = (attendee: {
  userId: string | null
  fullName: string
}): AuditActor => ({ id: attendee.userId, name: attendee.fullName })

export const auditUnits = (attendee: { units: AttendeeUnitModel[] }) =>
  attendee.units.map((unit) => ({
    unit: `${unit.tower}-${unit.number}`,
    coefficient: unit.coefficient,
    grantor: unit.grantorName,
  }))

export interface AuditInput {
  assemblyId: string
  kind: AuditKind
  at: string
  actor: AuditActor | null
  attendee?: { id: string; fullName: string } | null
  deviceHash?: string | null
  detail?: AuditDetail
}

const entriesOf = (assemblyId: string) =>
  db().auditEntries.filter((entry) => entry.assemblyId === assemblyId)

export function recordAudit(input: AuditInput): MockAuditEntry {
  const previous = entriesOf(input.assemblyId)
  const last = previous.at(-1)
  const sealed = {
    assemblyId: input.assemblyId,
    seq: (last?.seq ?? 0) + 1,
    kind: input.kind,
    at: new Date(input.at).toISOString(),
    actorId: input.actor?.id ?? null,
    actorName: input.actor?.name ?? SYSTEM_ACTOR,
    attendeeId: input.attendee?.id ?? null,
    attendeeName: input.attendee?.fullName ?? null,
    deviceHash: input.deviceHash ?? null,
    userAgent: globalForAudit.__vivaniaMockUserAgent ?? null,
    detail: input.detail ?? {},
    prevHash: last?.hash ?? genesisHash(input.assemblyId),
  }
  const entry = { ...sealed, id: crypto.randomUUID(), hash: auditHash(sealed) }
  db().auditEntries.push(entry)
  return entry
}

/** Mirrors a log event (F3-08) in the trail. */
export function recordEvent(
  event: {
    assemblyId: string
    type: AuditKind
    itemTitle: string | null
    userId: string
    userName: string
    at: string
  },
  extra: AuditDetail = {}
) {
  const detail: AuditDetail = { ...extra }
  if (event.itemTitle) detail.item = event.itemTitle
  recordAudit({
    assemblyId: event.assemblyId,
    kind: event.type,
    at: event.at,
    actor: { id: event.userId, name: event.userName },
    detail,
  })
}

export function auditOf(assemblyId: string): AssemblyAuditModel {
  const entries = entriesOf(assemblyId)
  let prev = genesisHash(assemblyId)
  let brokenAt: number | null = null
  for (const [index, entry] of entries.entries()) {
    const expected = auditHash({ ...entry, prevHash: prev })
    const matches =
      entry.seq === index + 1 &&
      entry.prevHash === prev &&
      entry.hash === expected
    if (!matches) {
      brokenAt = entry.seq
      break
    }
    prev = entry.hash
  }
  return {
    intact: brokenAt === null,
    brokenAt,
    lastHash: entries.at(-1)?.hash ?? null,
    entries: entries.map((entry) => ({
      seq: entry.seq,
      kind: entry.kind,
      at: entry.at,
      actorName: entry.actorName,
      attendeeName: entry.attendeeName,
      device: entry.deviceHash ? entry.deviceHash.slice(0, 8) : null,
      userAgent: entry.userAgent,
      detail: entry.detail,
      hash: entry.hash,
    })),
  }
}
