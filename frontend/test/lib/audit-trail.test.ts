import { describe, expect, it } from "vitest"
import {
  auditSummary,
  browserName,
  filterAudit,
  formatAuditTime,
} from "@/lib/audit-trail"
import type { AuditEntryModel } from "@/models/audit-model"

const entry = (patch: Partial<AuditEntryModel>): AuditEntryModel => ({
  seq: 1,
  kind: "CHECK_IN",
  at: "2026-12-18T00:04:31.000Z",
  actorName: "Diego Quintero",
  attendeeName: "Ana Pérez",
  device: null,
  userAgent: null,
  detail: {},
  hash: "a".repeat(64),
  ...patch,
})

describe("F4-04 audit trail helpers", () => {
  it("shows the time with seconds in Colombia", () => {
    expect(formatAuditTime("2026-12-18T00:04:31.000Z")).toMatch(/7:04:31/)
  })

  it("summarizes each kind in one short line", () => {
    const checkIn = entry({
      detail: {
        method: "QR",
        coefficient: 2.5,
        units: [{ unit: "1-101", coefficient: 2.5, grantor: null }],
      },
    })
    expect(auditSummary(checkIn)).toBe("QR · 1 unidad · 2,5 %")
    const ballot = entry({
      kind: "BALLOT",
      detail: { answer: "Sí", coefficient: 1.25 },
    })
    expect(auditSummary(ballot)).toBe("Sí · 1,25 %")
    const closed = entry({
      kind: "VOTING_CLOSED",
      detail: { approved: false, noQuorum: true, voters: 3 },
    })
    expect(auditSummary(closed)).toBe("Sin quórum · 3 votos")
    expect(auditSummary(entry({ kind: "DEVICE_BOUND" }))).toBe("")
  })

  it("names the phone and browser", () => {
    const iphone =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) " +
      "AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1"
    expect(browserName(iphone)).toBe("iPhone · Safari")
    const chrome =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "Chrome/131.0 Safari/537.36"
    expect(browserName(chrome)).toBe("Windows · Chrome")
    expect(browserName(null)).toBeNull()
  })

  it("filters by group and by name without accents", () => {
    const entries = [
      entry({ seq: 1 }),
      entry({ seq: 2, kind: "BALLOT", attendeeName: "Bruno Díaz" }),
      entry({ seq: 3, kind: "STARTED", attendeeName: null }),
    ]
    const votes = filterAudit(entries, "VOTES", "")
    expect(votes.map((e) => e.seq)).toEqual([2])
    const byName = filterAudit(entries, "ALL", "diaz")
    expect(byName.map((e) => e.seq)).toEqual([2])
    const byActor = filterAudit(entries, "ALL", "quintero")
    expect(byActor).toHaveLength(3)
  })
})
