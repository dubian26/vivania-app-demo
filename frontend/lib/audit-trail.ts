import { SIGNER_ROLE_LABELS, type SignerRole } from "@/models/minutes-model"
import {
  AUDIT_GROUP_OF,
  type AuditDetail,
  type AuditEntryModel,
  type AuditGroup,
} from "@/models/audit-model"

import { COLOMBIA_TIME_ZONE } from "./assembly-schedule"

// F4-04 (D-039): how the audit screen reads an entry.

// "7:04:31 p. m." in Colombia time: the trail keeps seconds.
export function formatAuditTime(at: string) {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(at))
}

const percent = (value: unknown) => {
  const number = typeof value === "number" ? value : 0
  const text = number.toLocaleString("es-CO", { maximumFractionDigits: 4 })
  return `${text} %`
}

const text = (value: unknown) => (typeof value === "string" ? value : "")

const units = (detail: AuditDetail) => {
  const list = Array.isArray(detail.units) ? detail.units : []
  return list.length === 1 ? "1 unidad" : `${list.length} unidades`
}

const votingResult = (detail: AuditDetail) => {
  if (detail.noQuorum === true) return "Sin quórum"
  return detail.approved === true ? "Aprobada" : "No aprobada"
}

// One short line with what the entry adds, or "" when the title says all.
export function auditSummary(entry: AuditEntryModel): string {
  const { detail } = entry
  switch (entry.kind) {
    case "CHECK_IN": {
      const method = detail.method === "QR" ? "QR" : "Manual"
      return `${method} · ${units(detail)} · ${percent(detail.coefficient)}`
    }
    case "LEFT":
    case "RETURNED":
      return detail.selfService === true ? "Desde su celular" : "En la mesa"
    case "VERIFICATION_OPENED":
    case "PRESENCE_CONFIRMED":
      return `Verificación ${detail.number}`
    case "VERIFICATION_CLOSED": {
      const absent = typeof detail.absent === "number" ? detail.absent : 0
      return (
        `Verificación ${detail.number} · ` +
        `${percent(detail.presentPercent)} presente · ` +
        `${absent} ausentes`
      )
    }
    case "BALLOT":
      // F5-02 (D-044): a secret ballot never says what was voted.
      return detail.secret === true
        ? `Voto secreto · ${percent(detail.coefficient)}`
        : `${text(detail.answer)} · ${percent(detail.coefficient)}`
    case "VOTING_OPENED":
      return detail.secret === true
        ? `«${text(detail.question)}» · Secreta`
        : `«${text(detail.question)}»`
    case "PROPOSAL_ADDED":
    case "PROPOSAL_WITHDRAWN":
      return `${detail.number}. «${text(detail.title)}»`
    case "VOTING_CLOSED": {
      const voters = typeof detail.voters === "number" ? detail.voters : 0
      return `${votingResult(detail)} · ${voters} votos`
    }
    case "ITEM_STARTED":
    case "ITEM_FINISHED":
      return `«${text(detail.item)}»`
    case "MINUTES_SIGNER_APPROVED":
      return SIGNER_ROLE_LABELS[detail.role as SignerRole] ?? ""
    case "MINUTES_APPROVED":
      return detail.via === "SIGNED"
        ? `Acta firmada · ${text(detail.hash).slice(0, 12)}`
        : `En línea · ${text(detail.hash).slice(0, 12)}`
    default:
      return ""
  }
}

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Macintosh|Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
]

// Order matters: Edge and Chrome also say "Safari".
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/Firefox\/|FxiOS/, "Firefox"],
  [/Chrome\/|CriOS/, "Chrome"],
  [/Safari\//, "Safari"],
]

// "iPhone · Safari" from the user agent; null when unknown.
export function browserName(userAgent: string | null): string | null {
  if (!userAgent) return null
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))
  const parts = [system?.[1], browser?.[1]].filter(Boolean)
  return parts.length > 0 ? parts.join(" · ") : null
}

const normalize = (value: string) => {
  const lower = value.toLowerCase()
  const decomposed = lower.normalize("NFD")
  return decomposed.replace(/[\u0300-\u036f]/g, "")
}

// Filter of the screen: by group and by a name (person or who did it).
export function filterAudit(
  entries: AuditEntryModel[],
  group: AuditGroup,
  query: string
): AuditEntryModel[] {
  const wanted = normalize(query.trim())
  return entries.filter((entry) => {
    if (group !== "ALL" && AUDIT_GROUP_OF[entry.kind] !== group) return false
    if (!wanted) return true
    const names = `${entry.attendeeName ?? ""} ${entry.actorName}`
    return normalize(names).includes(wanted)
  })
}
