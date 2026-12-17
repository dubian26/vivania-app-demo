"use client"

import {
  AUDIT_GROUP_LABELS,
  AUDIT_KIND_LABELS,
  type AssemblyAuditModel,
  type AuditEntryModel,
  type AuditGroup,
} from "@/models/audit-model"

import {
  auditSummary,
  browserName,
  filterAudit,
  formatAuditTime,
} from "@/lib/audit-trail"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Search, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react"
import { useState } from "react"

const GROUPS: AuditGroup[] = ["ALL", "DESK", "PRESENCE", "VOTES", "ASSEMBLY"]

const CHIP_ACTIVE = "border-primary bg-primary text-primary-foreground"
const CHIP_IDLE = "border-border text-muted-foreground hover:text-foreground"

const EMPTY_TRAIL =
  "Aún no hay registros. Aquí quedará cada registro en mesa, " +
  "verificación y voto."
const NO_MATCHES = "Ningún registro coincide con el filtro."
const INTACT_HINT =
  "Cada registro guarda la huella del anterior: si alguien cambia o " +
  "borra uno, la cadena deja de coincidir."

// F4-04 (D-039): audit trail of an assembly with the state of its chain.
export function AuditTrail({ audit }: { audit: AssemblyAuditModel }) {
  const [group, setGroup] = useState<AuditGroup>("ALL")
  const [query, setQuery] = useState("")
  const visible = filterAudit(audit.entries, group, query)
  // Newest first: what just happened is on top.
  const ordered = [...visible].reverse()

  return (
    <div className="flex flex-col gap-3">
      <ChainStatus audit={audit} />
      <div
        className={cn(
          "flex flex-col gap-2",
          "md:flex-row md:items-center md:justify-between"
        )}
      >
        <div
          role="group"
          aria-label="Tipo de registro"
          className="flex flex-wrap gap-1"
        >
          {GROUPS.map((option) => {
            const active = option === group
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setGroup(option)}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm outline-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/30",
                  active ? CHIP_ACTIVE : CHIP_IDLE
                )}
              >
                {AUDIT_GROUP_LABELS[option]}
              </button>
            )
          })}
        </div>
        <div className="relative md:w-72">
          <Search
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-3 size-4",
              "-translate-y-1/2 text-muted-foreground"
            )}
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar por nombre"
            className="pl-9"
          />
        </div>
      </div>
      <section
        aria-label="Registros"
        className="rounded-xl border border-border bg-card"
      >
        {ordered.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {audit.entries.length === 0 ? EMPTY_TRAIL : NO_MATCHES}
          </p>
        ) : (
          <ol className="flex flex-col">
            {ordered.map((entry) => (
              <AuditRow
                key={entry.seq}
                entry={entry}
                broken={audit.brokenAt !== null && entry.seq >= audit.brokenAt}
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function ChainStatus({ audit }: { audit: AssemblyAuditModel }) {
  const count = audit.entries.length
  const records = count === 1 ? "1 registro" : `${count} registros`
  if (!audit.intact) {
    return (
      <div
        role="alert"
        className={cn(
          "flex items-start gap-3 rounded-xl border p-3",
          "border-destructive/40 bg-destructive/10"
        )}
      >
        <ShieldAlert
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium">
            La cadena no coincide desde el registro {audit.brokenAt}
          </p>
          <p className="text-xs text-muted-foreground">
            Alguien cambió o borró registros por fuera de la aplicación.
          </p>
        </div>
      </div>
    )
  }
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border border-border bg-card p-3"
      )}
    >
      <ShieldCheck
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-primary"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-medium">Cadena íntegra · {records}</p>
        <p className="text-xs text-muted-foreground">{INTACT_HINT}</p>
        {audit.lastHash && (
          <p className="truncate font-mono text-xs text-muted-foreground">
            Sello {audit.lastHash.slice(0, 16)}
          </p>
        )}
      </div>
    </div>
  )
}

function AuditRow({
  entry,
  broken,
}: {
  entry: AuditEntryModel
  broken: boolean
}) {
  const summary = auditSummary(entry)
  const browser = browserName(entry.userAgent)
  const byOther =
    entry.attendeeName !== null && entry.actorName !== entry.attendeeName
  const meta = [
    byOther || entry.attendeeName === null ? `Por ${entry.actorName}` : null,
    browser,
  ].filter(Boolean)

  return (
    <li
      className={cn(
        "flex gap-3 border-b border-border/60 px-3 py-2.5 last:border-b-0",
        broken && "bg-destructive/5"
      )}
    >
      <div className="flex w-24 shrink-0 flex-col">
        <time
          dateTime={entry.at}
          className="text-xs text-muted-foreground tabular-nums"
        >
          {formatAuditTime(entry.at)}
        </time>
        <span className="text-xs text-muted-foreground/80 tabular-nums">
          #{entry.seq}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm break-words">
          {AUDIT_KIND_LABELS[entry.kind]}
          {entry.attendeeName && (
            <span className="text-muted-foreground">
              {` · ${entry.attendeeName}`}
            </span>
          )}
        </p>
        {summary && <p className="text-sm break-words">{summary}</p>}
        <p
          className={cn(
            "flex flex-wrap items-center gap-x-2 gap-y-0.5",
            "text-xs text-muted-foreground"
          )}
        >
          {meta.length > 0 && <span>{meta.join(" · ")}</span>}
          {entry.device && (
            <span className="flex items-center gap-1">
              <Smartphone aria-hidden="true" className="size-3.5" />
              <span className="font-mono">{entry.device}</span>
            </span>
          )}
        </p>
      </div>
    </li>
  )
}
