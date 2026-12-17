import type { MockVoting } from "../seed"
import { auditOf } from "../audit"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import {
  renderMinutesPdf,
  type MinutesData,
  type MinutesVoting,
} from "../minutes"
import { db } from "../store"
import { fileResponse, loadAssembly } from "./assembly-files"

// Mirrors backend get-assembly-minutes (F4-01, F4-07, D-040).

const date = (value: string) => new Date(value)
const dateOrNull = (value: string | null) => (value ? new Date(value) : null)

const unitLabel = (unit: { tower: string; number: string }) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

const byTime = <T extends { at: string }>(list: T[]) =>
  [...list].sort((a, b) => a.at.localeCompare(b.at))

const toMinutesVoting = (voting: MockVoting): MinutesVoting => {
  const result = voting.result
  return {
    question: voting.question,
    majority: voting.majority,
    options: voting.options,
    basis: voting.basis,
    planned: voting.planned,
    openedAt: date(voting.openedAt),
    closedAt: dateOrNull(voting.closedAt),
    voters: result?.voters ?? 0,
    yes: result?.yes ?? 0,
    no: result?.no ?? 0,
    abstain: result?.abstain ?? 0,
    optionWeights: result?.options ?? [],
    winner: result?.winner ?? null,
    base: result?.base ?? 0,
    required: result?.required ?? 0,
    requiredPercent: result?.requiredPercent ?? 0,
    approved: result?.approved ?? false,
    noQuorum: result?.noQuorum ?? false,
  }
}

export function minutesData(assemblyId: string): MinutesData {
  const store = db()
  const assembly = store.assemblies.find((a) => a.id === assemblyId)
  const condominium = store.condominiums.find(
    (c) => c.id === assembly?.condominiumId
  )
  if (!assembly || !condominium) throw Errors.assemblyNotExists()
  const of = <T extends { assemblyId: string }>(list: T[]) =>
    list.filter((entry) => entry.assemblyId === assemblyId)
  const roll = of(store.rollUnits)
  const notices = of(store.notices)
  const attendees = of(store.attendees)
  const names = new Map(attendees.map((a) => [a.id, a.fullName]))
  const owners = new Set(
    roll.flatMap((unit) => unit.owners.map((owner) => owner.userId))
  )
  const votings = of(store.votings)
  const audit = auditOf(assemblyId)
  const pauses = byTime(of(store.assemblyEvents)).filter(
    (event) => event.type === "SUSPENDED" || event.type === "RESUMED"
  )
  return {
    condominium: {
      name: condominium.name,
      taxId: condominium.taxId,
      address: condominium.address,
      city: condominium.city,
    },
    assembly: {
      type: assembly.type,
      location: assembly.location,
      scheduledAt: date(assembly.scheduledAt),
      convenedAt: dateOrNull(assembly.convenedAt),
      startedAt: dateOrNull(assembly.startedAt),
      finishedAt: dateOrNull(assembly.finishedAt),
    },
    rules: {
      quorumPercent: condominium.rules.quorumPercent,
      qualifiedMajorityPercent: condominium.rules.qualifiedMajorityPercent,
      votingBasis: condominium.rules.votingBasis,
    },
    roll: {
      units: roll.length,
      coefficient:
        Math.round(roll.reduce((t, u) => t + u.coefficient, 0) * 1e6) / 1e6,
      owners: owners.size,
    },
    notices: {
      sent: notices.filter((n) => n.status === "SENT").length,
      failed: notices.filter((n) => n.status === "FAILED").length,
    },
    attendees: [...attendees]
      .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt))
      .map((attendee) => ({
        id: attendee.id,
        fullName: attendee.fullName,
        document: attendee.document,
        method: attendee.method,
        registeredAt: date(attendee.registeredAt),
        units: attendee.units.map((unit) => ({
          label: unitLabel(unit),
          coefficient: unit.coefficient,
          grantorName: unit.grantorName,
        })),
      })),
    moves: byTime(of(store.attendanceMoves)).map((move) => ({
      attendeeId: move.attendeeId,
      attendeeName: names.get(move.attendeeId) ?? move.byName,
      kind: move.kind,
      at: date(move.at),
      selfService: move.selfService,
    })),
    agenda: of(store.agendaItems)
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        position: item.position,
        title: item.title,
        description: item.description,
        status: item.status,
        startedAt: dateOrNull(item.startedAt),
        finishedAt: dateOrNull(item.finishedAt),
        votings: votings
          .filter((voting) => voting.itemId === item.id)
          .sort((a, b) => a.openedAt.localeCompare(b.openedAt))
          .map(toMinutesVoting),
      })),
    verifications: of(store.verifications)
      .sort((a, b) => a.number - b.number)
      .map((v) => ({
        number: v.number,
        openedAt: date(v.openedAt),
        closedAt: dateOrNull(v.closedAt),
        confirmed: v.result?.confirmed ?? 0,
        absent: v.result?.absent ?? 0,
        presentPercent: v.result?.presentPercent ?? 0,
        reached: v.result?.reached ?? false,
      })),
    pauses: pauses.map((event) => ({
      kind: event.type as "SUSPENDED" | "RESUMED",
      at: date(event.at),
      byName: event.userName,
    })),
    seal: {
      entries: audit.entries.length,
      lastHash: audit.lastHash,
      intact: audit.intact,
    },
    generatedAt: new Date(),
  }
}

const fileDate = (at: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(
    new Date(at)
  )

/** GET /assemblies/:id/minutes: draft of the minutes as PDF. */
export async function minutes(ctx: MockContext): Promise<Response> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  if (assembly.status !== "FINISHED") throw Errors.assemblyNotFinished()
  const data = minutesData(assembly.id)
  const pdf = await renderMinutesPdf(data)
  const day = fileDate(assembly.scheduledAt)
  const name = `Acta ${data.condominium.name} ${day}.pdf`
  return fileResponse(new Uint8Array(pdf), "application/pdf", name)
}
