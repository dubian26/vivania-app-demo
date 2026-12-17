import {
  canonicalJson,
  genesisHash,
  sealAudit,
  verifyAudit,
  type AuditDraft,
  type AuditEntry,
} from '@/domain/assembly/audit'

const ASSEMBLY = 'assembly-1'

const draft = (kind: AuditDraft['kind'], minute: number): AuditDraft => ({
  assemblyId: ASSEMBLY,
  kind,
  at: new Date(Date.UTC(2026, 11, 17, 19, minute)),
  actorId: 'user-1',
  actorName: 'Diego Quintero',
  attendeeId: 'att-1',
  attendeeName: 'Ana Pérez',
  deviceHash: null,
  userAgent: 'Safari',
  detail: { units: [{ unit: '1-101', coefficient: 2.5 }], method: 'QR' },
})

function chain(): AuditEntry[] {
  const entries: AuditEntry[] = []
  const kinds: AuditDraft['kind'][] = ['CHECK_IN', 'DEVICE_BOUND', 'BALLOT']
  for (const [index, kind] of kinds.entries()) {
    const last = entries.at(-1) ?? null
    entries.push(sealAudit(`id-${index}`, draft(kind, index), last))
  }
  return entries
}

describe('F4-04 audit chain (D-039)', () => {
  it('numbers the entries and links each to the previous hash', () => {
    const entries = chain()
    expect(entries.map((entry) => entry.seq)).toEqual([1, 2, 3])
    expect(entries[0].prevHash).toBe(genesisHash(ASSEMBLY))
    expect(entries[1].prevHash).toBe(entries[0].hash)
    expect(verifyAudit(ASSEMBLY, entries)).toEqual({
      ok: true,
      brokenAt: null,
    })
  })

  it('detects a changed entry', () => {
    const entries = chain()
    entries[1] = { ...entries[1], actorName: 'Otra persona' }
    expect(verifyAudit(ASSEMBLY, entries)).toEqual({ ok: false, brokenAt: 2 })
  })

  it('detects a changed detail even with its hash recomputed', () => {
    const entries = chain()
    const forged = sealAudit(
      entries[0].id,
      { ...draft('CHECK_IN', 0), detail: { method: 'MANUAL' } },
      null,
    )
    entries[0] = forged
    expect(verifyAudit(ASSEMBLY, entries)).toEqual({ ok: false, brokenAt: 2 })
  })

  it('detects a removed entry', () => {
    const entries = chain()
    entries.splice(1, 1)
    expect(verifyAudit(ASSEMBLY, entries)).toEqual({ ok: false, brokenAt: 3 })
  })

  it('hashes the detail the same whatever the key order', () => {
    expect(canonicalJson({ b: 1, a: [true, null] })).toBe(
      canonicalJson({ a: [true, null], b: 1 }),
    )
  })
})
