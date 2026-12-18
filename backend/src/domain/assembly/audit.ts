import { createHash } from 'node:crypto'
import { ASSEMBLY_EVENT_TYPES } from './assembly-event'

/**
 * F4-04 (D-039): what the audit trail of an assembly records. The status
 * changes and agenda steps of the log (AssemblyEvents) are mirrored here
 * so the trail reads on its own.
 */
export const AUDIT_KINDS = [
  ...ASSEMBLY_EVENT_TYPES,
  'CHECK_IN',
  'DEVICE_BOUND',
  'DEVICE_RELEASED',
  'LEFT',
  'RETURNED',
  'VERIFICATION_OPENED',
  'PRESENCE_CONFIRMED',
  'VERIFICATION_CLOSED',
  'BALLOT',
  // F4-02/F4-03 (D-041): the minutes.
  'MINUTES_SUBMITTED',
  'MINUTES_SIGNER_APPROVED',
  'MINUTES_APPROVED',
] as const
export type AuditKind = (typeof AUDIT_KINDS)[number]

/** Plain JSON: the detail is hashed in a canonical form. */
export type AuditValue =
  | string
  | number
  | boolean
  | null
  | AuditValue[]
  | { [key: string]: AuditValue }
export type AuditDetail = { [key: string]: AuditValue }

/** An entry before it gets its place in the chain. */
export interface AuditDraft {
  assemblyId: string
  kind: AuditKind
  at: Date
  /** User who did it; null for the system or a holder without account. */
  actorId: string | null
  actorName: string
  attendeeId: string | null
  attendeeName: string | null
  /** F3-13: sha256 of the key of the phone that used the pass. */
  deviceHash: string | null
  /** Browser that sent the request. */
  userAgent: string | null
  detail: AuditDetail
}

/**
 * Append-only entry: each one carries the hash of the previous one, so
 * changing or removing any entry breaks every hash after it.
 */
export interface AuditEntry extends AuditDraft {
  id: string
  /** 1, 2, 3… within the assembly. */
  seq: number
  prevHash: string
  hash: string
}

export const SYSTEM_ACTOR = 'Sistema'

const sha256 = (text: string) =>
  createHash('sha256').update(text, 'utf8').digest('hex')

/** The chain of each assembly starts from a hash of its id. */
export const genesisHash = (assemblyId: string) =>
  sha256(`vivania:audit:${assemblyId}`)

/** JSON with sorted keys, so the same data always gives the same text. */
export function canonicalJson(value: AuditValue): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value)
    keys.sort()
    const present = keys.filter((key) => value[key] !== undefined)
    const pairs = present.map(
      (key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`,
    )
    return `{${pairs.join(',')}}`
  }
  return JSON.stringify(value)
}

export function auditHash(
  entry: Omit<AuditEntry, 'id' | 'hash'>,
): string {
  return sha256(
    canonicalJson([
      entry.assemblyId,
      entry.seq,
      entry.kind,
      entry.at.toISOString(),
      entry.actorId,
      entry.actorName,
      entry.attendeeId,
      entry.attendeeName,
      entry.deviceHash,
      entry.userAgent,
      entry.detail,
      entry.prevHash,
    ]),
  )
}

/** Places a draft after the last entry of the chain (null = first). */
export function sealAudit(
  id: string,
  draft: AuditDraft,
  last: Pick<AuditEntry, 'seq' | 'hash'> | null,
): AuditEntry {
  const sealed = {
    ...draft,
    seq: (last?.seq ?? 0) + 1,
    prevHash: last?.hash ?? genesisHash(draft.assemblyId),
  }
  return { ...sealed, id, hash: auditHash(sealed) }
}

export interface AuditCheck {
  ok: boolean
  /** First entry that does not match, when the chain is broken. */
  brokenAt: number | null
}

/** Recomputes the chain, oldest first. */
export function verifyAudit(
  assemblyId: string,
  entries: AuditEntry[],
): AuditCheck {
  let prev = genesisHash(assemblyId)
  for (const [index, entry] of entries.entries()) {
    const expected = auditHash({ ...entry, prevHash: prev })
    if (
      entry.seq !== index + 1 ||
      entry.assemblyId !== assemblyId ||
      entry.prevHash !== prev ||
      entry.hash !== expected
    ) {
      return { ok: false, brokenAt: entry.seq }
    }
    prev = entry.hash
  }
  return { ok: true, brokenAt: null }
}

/** Short and readable: the first characters of the device hash. */
export const shortHash = (hash: string | null) =>
  hash ? hash.slice(0, 8) : null
