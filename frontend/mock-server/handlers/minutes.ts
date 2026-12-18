import type {
  MockAssembly,
  MockMinutesReview,
  MockMinutesSigner,
  MockProposal,
  MockVoting,
} from "../seed"
import { auditOf } from "../audit"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import {
  renderMinutesPdf,
  type MinutesData,
  type MinutesVoting,
} from "../minutes"
import { db, findCondominiumById } from "../store"
import { fileResponse, loadAssembly } from "./assembly-files"
import { loadMine } from "./my-assemblies"
import { ownersOf } from "./desk"
import { takeUpload } from "./uploads"
import { recordAudit, userActor, type AuditActor } from "../audit"
import { getFile, putFile } from "../files"
import { validate } from "../validate-fields"
import { REPORT_CONTENT_TYPE, renderAssemblyWorkbook } from "../report"
import { createHash } from "node:crypto"
import type { IdResult } from "@/models/id-result"
import {
  MAX_COMMISSION,
  MAX_OBSERVATIONS,
  MAX_SUMMARY,
  type MinutesApproval,
  type MinutesReviewInput,
  type MinutesReviewModel,
  type MyMinutesModel,
  type SignerRole,
} from "@/models/minutes-model"

// Mirrors backend minutes.service, get-assembly-minutes and
// minutes-review.handlers (F4-01, F4-07, D-040; F4-02, F4-03, D-041).

export const reviewOf = (assemblyId: string) =>
  db().minutesReviews.find((review) => review.assemblyId === assemblyId) ?? null

const date = (value: string) => new Date(value)
const dateOrNull = (value: string | null) => (value ? new Date(value) : null)

const unitLabel = (unit: { tower: string; number: string }) =>
  unit.tower ? `${unit.tower} - ${unit.number}` : unit.number

const byTime = <T extends { at: string }>(list: T[]) =>
  [...list].sort((a, b) => a.at.localeCompare(b.at))

const toMinutesVoting = (
  voting: MockVoting,
  proposals: MockProposal[]
): MinutesVoting => {
  const result = voting.result
  const proposal = proposals.find((p) => p.id === voting.proposalId)
  return {
    question: voting.question,
    majority: voting.majority,
    options: voting.options,
    basis: voting.basis,
    planned: voting.planned,
    secret: voting.secret === true,
    proposalNumber: proposal?.number ?? null,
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

export function minutesData(
  assemblyId: string,
  review: MockMinutesReview | null = reviewOf(assemblyId),
  approval: MinutesData["approval"] = null
): MinutesData {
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
  const proposals = of(store.proposals).sort((a, b) => a.number - b.number)
  const audit = auditOf(assemblyId)
  const firstCall = store.assemblies.find(
    (a) => a.id === assembly.secondCallOf
  )
  const secondCall = store.assemblies.find(
    (a) => a.secondCallOf === assembly.id
  )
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
      // F4-05: a second call and the meeting it replaces name each other.
      firstCallAt: firstCall ? date(firstCall.scheduledAt) : null,
      secondCallAt: secondCall ? date(secondCall.scheduledAt) : null,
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
        owners: ownersOf(attendee),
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
        summary: review?.summaries[item.id] ?? null,
        status: item.status,
        startedAt: dateOrNull(item.startedAt),
        finishedAt: dateOrNull(item.finishedAt),
        votings: votings
          .filter((voting) => voting.itemId === item.id)
          .sort((a, b) => a.openedAt.localeCompare(b.openedAt))
          .map((voting) => toMinutesVoting(voting, proposals)),
        proposals: proposals
          .filter((proposal) => proposal.itemId === item.id)
          .map((proposal) => ({
            number: proposal.number,
            title: proposal.title,
            description: proposal.description,
            proposerName: proposal.proposerName,
            withdrawn: proposal.status === "WITHDRAWN",
          })),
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
    signers: (review?.signers ?? []).map((signer) => ({
      role: signer.role,
      fullName: signer.fullName,
      approvedAt: dateOrNull(signer.approvedAt),
    })),
    observations: review?.observations ?? null,
    approval,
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

const pdfName = (assembly: MockAssembly) => {
  const name = findCondominiumById(assembly.condominiumId)?.name ?? ""
  return `Acta ${name} ${fileDate(assembly.scheduledAt)}.pdf`
}

/** The frozen PDF once approved, otherwise a fresh draft. */
async function minutesPdf(assembly: MockAssembly): Promise<Response> {
  const review = reviewOf(assembly.id)
  if (review?.status === "APPROVED" && review.pdfKey) {
    const stored = await getFile(review.pdfKey)
    if (!stored) throw Errors.minutesFileMissing()
    return fileResponse(stored.data, "application/pdf", pdfName(assembly))
  }
  const pdf = await renderMinutesPdf(minutesData(assembly.id, review))
  return fileResponse(new Uint8Array(pdf), "application/pdf", pdfName(assembly))
}

/** GET /assemblies/:id/minutes: the minutes as PDF. */
export async function minutes(ctx: MockContext): Promise<Response> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  if (assembly.status !== "FINISHED") throw Errors.assemblyNotFinished()
  return minutesPdf(assembly)
}

/** GET /assemblies/:id/report: attendance and results as .xlsx (F4-06). */
export async function report(ctx: MockContext): Promise<Response> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  if (assembly.status !== "FINISHED") throw Errors.assemblyNotFinished()
  const review = reviewOf(assembly.id)
  const approval =
    review?.status === "APPROVED" && review.approvedAt && review.approvedVia
      ? { at: new Date(review.approvedAt), via: review.approvedVia }
      : null
  const data = minutesData(assembly.id, review, approval)
  const book = await renderAssemblyWorkbook(data)
  const name = pdfName(assembly)
    .replace(/^Acta /, "Asamblea ")
    .replace(/\.pdf$/, ".xlsx")
  return fileResponse(new Uint8Array(book), REPORT_CONTENT_TYPE, name)
}

// --- Review (F4-02) ------------------------------------------------------

async function loadFinished(ctx: MockContext) {
  const loaded = await loadAssembly(ctx, "/asambleas/acta")
  if (loaded.assembly.status !== "FINISHED") {
    throw Errors.assemblyNotFinished()
  }
  return loaded
}

const ROLE_ORDER: Record<SignerRole, number> = {
  PRESIDENT: 0,
  SECRETARY: 1,
  COMMISSION: 2,
}

const sortSigners = (signers: MockMinutesSigner[]) =>
  [...signers].sort(
    (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.position - b.position
  )

const emptyReview = (
  assemblyId: string,
  userId: string
): MockMinutesReview => ({
  assemblyId,
  status: "DRAFT",
  summaries: {},
  observations: null,
  signers: [],
  updatedBy: userId,
  updatedAt: new Date().toISOString(),
  submittedAt: null,
  approvedAt: null,
  approvedVia: null,
  pdfKey: null,
  pdfHash: null,
  signedKey: null,
  signedFileName: null,
  signedContentType: null,
})

const canApproveOnline = (review: MockMinutesReview) =>
  review.signers.every((signer) => signer.userId !== null)

const hasSigner = (review: MockMinutesReview, role: SignerRole) =>
  review.signers.some((signer) => signer.role === role)

function storeReview(review: MockMinutesReview) {
  const list = db().minutesReviews
  const index = list.findIndex((r) => r.assemblyId === review.assemblyId)
  if (index >= 0) list[index] = review
  else list.push(review)
}

// GET /assemblies/:id/minutes/review
export async function review(ctx: MockContext): Promise<MinutesReviewModel> {
  const { context, assembly } = await loadFinished(ctx)
  const current =
    reviewOf(assembly.id) ?? emptyReview(assembly.id, context.user.id)
  const attendees = db().attendees.filter((a) => a.assemblyId === assembly.id)
  const items = db()
    .agendaItems.filter((item) => item.assemblyId === assembly.id)
    .sort((a, b) => a.position - b.position)
  return {
    assemblyId: assembly.id,
    status: current.status,
    observations: current.observations,
    summaries: current.summaries,
    signers: current.signers.map((signer) => ({
      attendeeId: signer.attendeeId,
      role: signer.role,
      fullName: signer.fullName,
      hasAccount: signer.userId !== null,
      approvedAt: signer.approvedAt,
    })),
    attendees: attendees
      .map((attendee) => ({
        id: attendee.id,
        fullName: attendee.fullName,
        hasAccount: attendee.userId !== null,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es")),
    items: items.map((item) => ({
      id: item.id,
      position: item.position,
      title: item.title,
      treated: item.status !== "PENDING",
    })),
    onlineApproval: canApproveOnline(current),
    submittedAt: current.submittedAt,
    approvedAt: current.approvedAt,
    approvedVia: current.approvedVia,
    pdfHash: current.pdfHash,
    signedFileName: current.signedFileName,
  }
}

const clean = (value: unknown) =>
  typeof value === "string" ? value.trim() : ""

// PUT /assemblies/:id/minutes/review
export async function saveReview(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadFinished(ctx)
  const body = await ctx.body<Partial<MinutesReviewInput>>()
  const commissionIds = body.commissionIds ?? []
  const observations = clean(body.observations)
  const errors: Record<string, string> = {}
  if (commissionIds.length > MAX_COMMISSION) {
    const limit = `hasta ${MAX_COMMISSION} personas`
    errors.commissionIds = `La comisión verificadora admite ${limit}`
  }
  if (observations.length > MAX_OBSERVATIONS) {
    const limit = `hasta ${MAX_OBSERVATIONS} caracteres`
    errors.observations = `Las observaciones admiten ${limit}`
  }
  const summaries: Record<string, string> = {}
  for (const [itemId, value] of Object.entries(body.summaries ?? {})) {
    const summary = clean(value)
    if (summary.length > MAX_SUMMARY) {
      errors[`summaries.${itemId}`] =
        `El resumen admite hasta ${MAX_SUMMARY} caracteres`
    }
    if (summary) summaries[itemId] = summary
  }
  validate(errors)

  const current =
    reviewOf(assembly.id) ?? emptyReview(assembly.id, context.user.id)
  if (current.status === "APPROVED") throw Errors.minutesApproved()
  const attendees = db().attendees.filter((a) => a.assemblyId === assembly.id)
  const chosen: [string, SignerRole][] = [
    ...(body.presidentId
      ? [[body.presidentId, "PRESIDENT"] as [string, SignerRole]]
      : []),
    ...(body.secretaryId
      ? [[body.secretaryId, "SECRETARY"] as [string, SignerRole]]
      : []),
    ...commissionIds.map((id): [string, SignerRole] => [id, "COMMISSION"]),
  ]
  const ids = chosen.map(([id]) => id)
  if (new Set(ids).size !== ids.length) throw Errors.minutesSignerRepeated()
  const signers = chosen.map(([id, role], position): MockMinutesSigner => {
    const attendee = attendees.find((a) => a.id === id)
    if (!attendee) throw Errors.minutesSignerNotAttendee()
    return {
      attendeeId: attendee.id,
      role,
      position,
      fullName: attendee.fullName,
      userId: attendee.userId,
      approvedAt: null,
    }
  })
  const inReview = current.status === "IN_REVIEW"
  if (inReview && (!body.presidentId || !body.secretaryId)) {
    throw Errors.minutesSignersMissing()
  }
  const itemIds = new Set(
    db()
      .agendaItems.filter((item) => item.assemblyId === assembly.id)
      .map((item) => item.id)
  )
  if (Object.keys(summaries).some((id) => !itemIds.has(id))) {
    throw Errors.minutesItemNotExists()
  }
  const hadApprovals = current.signers.some((s) => s.approvedAt !== null)
  storeReview({
    ...current,
    summaries,
    observations: observations || null,
    signers: sortSigners(signers),
    updatedBy: context.user.id,
    updatedAt: new Date().toISOString(),
  })
  const message =
    inReview && hadApprovals
      ? "Acta guardada. Los firmantes deben aprobarla de nuevo."
      : "Acta guardada."
  return { id: assembly.id, message }
}

// POST /assemblies/:id/minutes/submit
export async function submit(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadFinished(ctx)
  const current = reviewOf(assembly.id)
  if (current?.status === "APPROVED") throw Errors.minutesApproved()
  if (current?.status === "IN_REVIEW") throw Errors.minutesNotInReview()
  if (
    !current ||
    !hasSigner(current, "PRESIDENT") ||
    !hasSigner(current, "SECRETARY")
  ) {
    throw Errors.minutesSignersMissing()
  }
  const at = new Date().toISOString()
  storeReview({ ...current, status: "IN_REVIEW", submittedAt: at })
  recordAudit({
    assemblyId: assembly.id,
    kind: "MINUTES_SUBMITTED",
    at,
    actor: userActor(context.user),
    detail: {
      signers: current.signers.map((signer) => ({
        role: signer.role,
        name: signer.fullName,
      })),
    },
  })
  const message = canApproveOnline(current)
    ? "Acta enviada a los firmantes."
    : "Acta enviada. Algún firmante no tiene cuenta: sube el acta firmada."
  return { id: assembly.id, message }
}

/** Draws the approved minutes, stores them with their hash (D-041). */
async function freeze(
  assembly: MockAssembly,
  current: MockMinutesReview,
  via: MinutesApproval,
  actor: AuditActor,
  signed?: { key: string; fileName: string; contentType: string }
) {
  const at = new Date()
  const data = minutesData(assembly.id, current, { at, via })
  const pdf = new Uint8Array(await renderMinutesPdf(data))
  const hash = createHash("sha256").update(pdf).digest("hex")
  const key = `minutes/${assembly.id}/acta.pdf`
  await putFile(key, { data: pdf, contentType: "application/pdf" })
  storeReview({
    ...current,
    status: "APPROVED",
    approvedAt: at.toISOString(),
    approvedVia: via,
    pdfKey: key,
    pdfHash: hash,
    signedKey: signed?.key ?? null,
    signedFileName: signed?.fileName ?? null,
    signedContentType: signed?.contentType ?? null,
  })
  recordAudit({
    assemblyId: assembly.id,
    kind: "MINUTES_APPROVED",
    at: at.toISOString(),
    actor,
    detail: { via, hash },
  })
}

// POST /assemblies/:id/minutes/signed { uploadKey }
export async function signed(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadFinished(ctx)
  const body = await ctx.body<{ uploadKey?: string }>()
  if (!body.uploadKey) validate({ uploadKey: "Adjunta el acta firmada." })
  const current = reviewOf(assembly.id)
  if (current?.status === "APPROVED") throw Errors.minutesApproved()
  if (current?.status !== "IN_REVIEW") throw Errors.minutesNotInReview()
  const file = takeUpload(context, body.uploadKey!)
  await freeze(assembly, current, "SIGNED", userActor(context.user), {
    key: file.storageKey,
    fileName: file.fileName,
    contentType: file.contentType,
  })
  return { id: assembly.id, message: "Acta aprobada y publicada." }
}

// GET /assemblies/:id/minutes/signed
export async function signedFile(ctx: MockContext): Promise<Response> {
  const { assembly } = await loadFinished(ctx)
  const current = reviewOf(assembly.id)
  if (!current?.signedKey) throw Errors.minutesFileMissing()
  const stored = await getFile(current.signedKey)
  if (!stored) throw Errors.minutesFileMissing()
  return fileResponse(
    stored.data,
    current.signedContentType ?? stored.contentType,
    current.signedFileName ?? "Acta firmada"
  )
}

// --- Mis asambleas (F4-02, F4-03) ----------------------------------------

/** What the person sees of the minutes in "Mis asambleas". */
export function myMinutes(assemblyId: string, userId: string): MyMinutesModel {
  const current = reviewOf(assemblyId)
  const signer = current?.signers.find((s) => s.userId === userId) ?? null
  return {
    published: current?.status === "APPROVED",
    inReview: current?.status === "IN_REVIEW",
    role: signer?.role ?? null,
    approvedAt: signer?.approvedAt ?? null,
  }
}

// POST /assemblies/:id/mine/minutes/approve
export async function approveMine(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadMine(ctx)
  const current = reviewOf(assembly.id)
  if (current?.status === "APPROVED") throw Errors.minutesApproved()
  if (current?.status !== "IN_REVIEW") throw Errors.minutesNotInReview()
  const signer = current.signers.find((s) => s.userId === context.user.id)
  if (!signer) throw Errors.minutesNotSigner()
  if (signer.approvedAt) throw Errors.minutesAlreadyApproved()
  const at = new Date().toISOString()
  signer.approvedAt = at
  storeReview(current)
  recordAudit({
    assemblyId: assembly.id,
    kind: "MINUTES_SIGNER_APPROVED",
    at,
    actor: userActor(context.user),
    detail: { role: signer.role },
  })
  const complete =
    canApproveOnline(current) &&
    current.signers.every((s) => s.approvedAt !== null)
  if (!complete) return { id: assembly.id, message: "Aprobaste el acta." }
  await freeze(assembly, current, "ONLINE", userActor(context.user))
  return {
    id: assembly.id,
    message: "Aprobaste el acta. Quedó aprobada y publicada.",
  }
}

// GET /assemblies/:id/mine/minutes
export async function myMinutesFile(ctx: MockContext): Promise<Response> {
  const { context, assembly } = await loadMine(ctx)
  const current = reviewOf(assembly.id)
  const isSigner =
    current?.status === "IN_REVIEW" &&
    current.signers.some((s) => s.userId === context.user.id)
  if (current?.status !== "APPROVED" && !isSigner) {
    throw Errors.minutesNotPublished()
  }
  return minutesPdf(assembly)
}
