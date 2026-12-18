import type { AuditDetail } from "@/models/audit-model"
import type { IdResult } from "@/models/id-result"
import type { ProposalModel } from "@/models/proposal-model"
import type { UserInfoModel } from "@/models/user-info-model"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { recordEvent } from "../audit"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import { liveChange } from "../live-queue"
import type { MockAgendaItem, MockAssembly, MockProposal } from "../seed"
import { db } from "../store"

// Mirrors backend proposal.handlers.ts (F5-03, D-044).

async function load(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return { assembly, user: context.user }
}

const nameOf = (user: UserInfoModel) =>
  `${user.firstName} ${user.lastName}`.trim() || user.email

function log(
  assembly: MockAssembly,
  type: "PROPOSAL_ADDED" | "PROPOSAL_WITHDRAWN",
  user: UserInfoModel,
  at: string,
  item: MockAgendaItem | undefined,
  detail: AuditDetail
) {
  const event = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    type,
    itemId: item?.id ?? null,
    itemTitle: item?.title ?? null,
    userId: user.id,
    userName: nameOf(user),
    at,
  }
  db().assemblyEvents.push(event)
  recordEvent(event, detail)
}

const proposalsOf = (assemblyId: string) =>
  db()
    .proposals.filter((p) => p.assemblyId === assemblyId)
    .sort((a, b) => a.number - b.number)

const field = (value: unknown) =>
  typeof value === "string" ? value.trim() : ""

// GET /assemblies/:id/proposals
export async function list(ctx: MockContext): Promise<ProposalModel[]> {
  const { assembly } = await load(ctx, "/asambleas/acceso")
  const votings = db()
    .votings.filter((v) => v.assemblyId === assembly.id)
    .sort((a, b) => a.openedAt.localeCompare(b.openedAt))
  return proposalsOf(assembly.id).map((proposal) => {
    const item = db().agendaItems.find((i) => i.id === proposal.itemId)
    return {
      ...proposal,
      itemPosition: item?.position ?? 0,
      itemTitle: item?.title ?? "",
      votingIds: votings
        .filter((v) => v.proposalId === proposal.id)
        .map((v) => v.id),
    }
  })
}

// POST /assemblies/:id/proposals
export async function create(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const body = await ctx.body<Record<string, unknown>>()
  const title = field(body.title)
  const proposerName = field(body.proposerName)
  const description = field(body.description) || null
  const messages: string[] = []
  if (title.length < 3) {
    messages.push("Escribe la proposición (mínimo 3 caracteres)")
  }
  if (title.length > 200) {
    messages.push("La proposición admite máximo 200 caracteres")
  }
  if (proposerName.length < 3) messages.push("Escribe quién la propone")
  if (proposerName.length > 120) {
    messages.push("El nombre admite máximo 120 caracteres")
  }
  if (description && description.length > 1000) {
    messages.push("El detalle admite máximo 1000 caracteres")
  }
  if (messages.length > 0) {
    throw Errors.validation(
      messages.map((message) => ({ property: "", message }))
    )
  }
  if (assembly.status !== "IN_PROGRESS") throw Errors.assemblyNotInProgress()
  const item = db().agendaItems.find(
    (i) => i.assemblyId === assembly.id && i.status === "IN_PROGRESS"
  )
  if (!item) throw Errors.proposalNoItemInProgress()
  const at = new Date().toISOString()
  const last = proposalsOf(assembly.id).at(-1)?.number ?? 0
  const proposal: MockProposal = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    itemId: item.id,
    number: last + 1,
    title,
    description,
    proposerName,
    status: "RECORDED",
    createdByName: nameOf(user).slice(0, 101),
    createdAt: at,
    withdrawnAt: null,
  }
  db().proposals.push(proposal)
  log(assembly, "PROPOSAL_ADDED", user, at, item, {
    proposalId: proposal.id,
    number: proposal.number,
    title,
    description,
    proposerName,
  })
  liveChange(assembly.id, "assembly")
  return {
    id: proposal.id,
    message: `Proposición ${proposal.number} registrada.`,
  }
}

// POST /assemblies/:id/proposals/:proposalId/withdraw
export async function withdraw(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  if (assembly.status !== "IN_PROGRESS") throw Errors.assemblyNotInProgress()
  const proposal = db().proposals.find(
    (p) => p.assemblyId === assembly.id && p.id === ctx.params.proposalId
  )
  if (!proposal) throw Errors.proposalNotExists()
  if (proposal.status === "WITHDRAWN") throw Errors.proposalWithdrawn()
  if (db().votings.some((v) => v.proposalId === proposal.id)) {
    throw Errors.proposalAlreadyVoted()
  }
  const at = new Date().toISOString()
  proposal.status = "WITHDRAWN"
  proposal.withdrawnAt = at
  const item = db().agendaItems.find((i) => i.id === proposal.itemId)
  log(assembly, "PROPOSAL_WITHDRAWN", user, at, item, {
    proposalId: proposal.id,
    number: proposal.number,
    title: proposal.title,
  })
  liveChange(assembly.id, "assembly")
  return {
    id: proposal.id,
    message: `Proposición ${proposal.number} retirada.`,
  }
}
