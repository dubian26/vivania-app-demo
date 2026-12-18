import type { AssemblyEventType } from "@/models/assembly-model"
import type { VotingBasis } from "@/models/condominium-model"
import type { AuditDetail } from "@/models/audit-model"
import type { IdResult } from "@/models/id-result"
import type {
  BallotChoice,
  CannotVote,
  PassDevice,
  PassVotingModel,
  VotingModel,
  VotingQuestionModel,
  VotingResultModel,
} from "@/models/presence-model"
import type { UserInfoModel } from "@/models/user-info-model"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type {
  MockAgendaItem,
  MockAssembly,
  MockAttendee,
  MockBallot,
  MockVoting,
} from "../seed"
import { recordEvent } from "../audit"
import { db, findCondominiumById } from "../store"
import { isPresent, quorumOf, quorumSummary } from "./desk"
import { close, confirmedIds, currentOf, openCheck } from "./presence"
import { parseAnswers } from "../vote-answers"
import { liveChange } from "../live-queue"

// Mirrors backend voting.* handlers, pass voting and
// domain/assembly/voting.ts (F3-09, F3-10, D-033).

const round6 = (value: number) => Math.round(value * 1e6) / 1e6

export const weightOf = (
  basis: VotingBasis,
  units: { coefficient: number }[]
) =>
  basis === "UNIT"
    ? units.length
    : round6(units.reduce((sum, unit) => sum + unit.coefficient, 0))

type CastVote = Pick<MockBallot, "option" | "coefficient" | "units"> & {
  choice: BallotChoice | null
}

const ballotWeight = (basis: VotingBasis, vote: CastVote) =>
  basis === "UNIT" ? vote.units : vote.coefficient

const ballotsOf = (votingId: string) =>
  db().ballots.filter((ballot) => ballot.votingId === votingId)

const votingsOf = (assemblyId: string) =>
  db()
    .votings.filter((v) => v.assemblyId === assemblyId)
    .sort((a, b) => a.openedAt.localeCompare(b.openedAt))

const itemOf = (assemblyId: string, itemId: string) =>
  db().agendaItems.find(
    (item) => item.assemblyId === assemblyId && item.id === itemId
  )

function log(
  assembly: MockAssembly,
  type: AssemblyEventType,
  user: UserInfoModel,
  at: string,
  item?: MockAgendaItem,
  detail: AuditDetail = {}
) {
  const name = `${user.firstName} ${user.lastName}`.trim()
  const event = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    type,
    itemId: item?.id ?? null,
    itemTitle: item?.title ?? null,
    userId: user.id,
    userName: name || user.email,
    at,
  }
  db().assemblyEvents.push(event)
  // F4-04 (D-039): mirrored in the audit trail.
  recordEvent(event, detail)
}

// Simple: «Sí» above half of who is present (or voted and left);
// qualified: at least the % of the rules over the whole roll. In
// multiple choice the leader wins only if it reaches that majority and
// is not tied (D-034). Without quorum nothing is approved (D-035).
function tally(assembly: MockAssembly, voting: MockVoting): VotingResultModel {
  const ballots = ballotsOf(voting.id)
  // F5-02 (D-044): a secret voting keeps its answers apart.
  const votes: CastVote[] = voting.secret
    ? db().secretVotes.filter((vote) => vote.votingId === voting.id)
    : ballots
  const weight = (list: CastVote[]) =>
    round6(list.reduce((total, b) => total + ballotWeight(voting.basis, b), 0))
  const sum = (choice: BallotChoice) =>
    weight(votes.filter((b) => b.choice === choice))
  const options = voting.options.map((_, index) =>
    weight(votes.filter((b) => b.choice === "OPTION" && b.option === index))
  )
  const yes = sum("YES")
  const voted = new Set(ballots.map((b) => b.attendeeId))
  const present = round6(
    db()
      .attendees.filter(
        (a) => a.assemblyId === assembly.id && (isPresent(a) || voted.has(a.id))
      )
      .reduce((total, a) => total + weightOf(voting.basis, a.units), 0)
  )
  const qualified = voting.majority === "QUALIFIED"
  const roll = db().rollUnits.filter((u) => u.assemblyId === assembly.id)
  const percent =
    findCondominiumById(assembly.condominiumId)?.rules
      .qualifiedMajorityPercent ?? 70
  const base = qualified ? weightOf(voting.basis, roll) : present
  const required = qualified
    ? round6((base * percent) / 100)
    : round6(present / 2)
  const reaches = (value: number) =>
    qualified ? value > 0 && value >= required : value > required

  const quorumReached = quorumOf(assembly).reached
  let winner: number | null = null
  if (options.length > 0) {
    const top = Math.max(0, ...options)
    const leaders = options.filter((value) => value === top).length
    if (leaders === 1 && reaches(top)) winner = options.indexOf(top)
  }
  const approved =
    quorumReached && (options.length > 0 ? winner !== null : reaches(yes))
  return {
    yes,
    no: sum("NO"),
    abstain: sum("ABSTAIN"),
    options,
    winner: quorumReached ? winner : null,
    noQuorum: !quorumReached,
    base,
    required,
    requiredPercent: qualified ? percent : 50,
    voters: voted.size,
    approved,
  }
}

// D-034: whether the answer fits the question.
export function validChoice(
  voting: MockVoting,
  choice: unknown,
  option: unknown
) {
  if (choice === "ABSTAIN") return option === undefined || option === null
  if (voting.options.length === 0) {
    return (choice === "YES" || choice === "NO") && option == null
  }
  return (
    choice === "OPTION" &&
    typeof option === "number" &&
    Number.isInteger(option) &&
    option >= 0 &&
    option < voting.options.length
  )
}

function closeVoting(
  assembly: MockAssembly,
  voting: MockVoting,
  user: UserInfoModel
) {
  if (voting.closedAt !== null) return
  const at = new Date().toISOString()
  voting.closedAt = at
  voting.closedByName = `${user.firstName} ${user.lastName}`.trim()
  const check = currentOf(assembly)
  if (check && check.id === voting.verificationId) {
    close(assembly, check, at, user)
  }
  const result = tally(assembly, voting)
  voting.result = result
  liveChange(assembly.id, "voting")
  const item = itemOf(assembly.id, voting.itemId)
  log(assembly, "VOTING_CLOSED", user, at, item, {
    votingId: voting.id,
    question: voting.question,
    ...(result as unknown as AuditDetail),
  })
}

// Suspending or finishing the assembly closes (and counts) the voting.
export function closeOpenVoting(assembly: MockAssembly, user: UserInfoModel) {
  const open = votingsOf(assembly.id).find((v) => v.closedAt === null)
  if (open) closeVoting(assembly, open, user)
}

export const hasOpenVoting = (assemblyId: string, itemId: string) =>
  votingsOf(assemblyId).some((v) => v.itemId === itemId && !v.closedAt)

export const countBallots = (assemblyId: string) => {
  const ids = new Set(votingsOf(assemblyId).map((v) => v.id))
  return db().ballots.filter((b) => ids.has(b.votingId)).length
}

// D-005/D-033: who may vote now, and the voting as they see it.
export function passVoting(
  assembly: MockAssembly,
  attendee: MockAttendee,
  device: PassDevice
): {
  voting: MockVoting
  reason: CannotVote | null
  view: PassVotingModel
} | null {
  const voting = votingsOf(assembly.id).find((v) => v.closedAt === null)
  if (!voting) return null
  const check = currentOf(assembly)
  const ownCheck = check && check.id === voting.verificationId ? check : null
  const mine = ballotsOf(voting.id).find((b) => b.attendeeId === attendee.id)
  let reason: CannotVote | null = null
  if (mine) reason = "ALREADY_VOTED"
  else if (device !== "THIS") reason = "OTHER_DEVICE"
  else if (!isPresent(attendee)) reason = "NOT_PRESENT"
  else if (
    ownCheck &&
    !confirmedIds(ownCheck.id).has(attendee.id) &&
    attendee.registeredAt < ownCheck.openedAt
  ) {
    reason = "CONFIRM_FIRST"
  }
  const item = itemOf(assembly.id, voting.itemId)
  return {
    voting,
    reason,
    view: {
      id: voting.id,
      itemPosition: item?.position ?? 0,
      itemTitle: item?.title ?? "",
      question: voting.question,
      majority: voting.majority,
      options: voting.options,
      secret: voting.secret === true,
      choice: mine?.choice ?? null,
      option: mine?.option ?? null,
      cannotVote: reason,
    },
  }
}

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

// GET /assemblies/:id/votings
export async function list(ctx: MockContext): Promise<VotingModel[]> {
  const { assembly } = await load(ctx, "/asambleas/acceso")
  return votingsOf(assembly.id).map((voting) => {
    const item = itemOf(assembly.id, voting.itemId)
    return {
      id: voting.id,
      itemId: voting.itemId,
      itemPosition: item?.position ?? 0,
      itemTitle: item?.title ?? "",
      planned: voting.planned,
      question: voting.question,
      majority: voting.majority,
      options: voting.options,
      secret: voting.secret === true,
      proposalId: voting.proposalId ?? null,
      basis: voting.basis,
      openedByName: voting.openedByName,
      openedAt: voting.openedAt,
      closedAt: voting.closedAt,
      voters: voting.result?.voters ?? ballotsOf(voting.id).length,
      result: voting.result,
    }
  })
}

function liveQuestion(body: {
  question?: unknown
  majority?: unknown
  options?: unknown
  secret?: unknown
}): VotingQuestionModel | null {
  if (body.question === undefined || body.question === null) return null
  const question = typeof body.question === "string" ? body.question.trim() : ""
  if (question.length < 5 || question.length > 300) {
    const message =
      question.length < 5
        ? "Escribe la pregunta (mínimo 5 caracteres)"
        : "La pregunta admite máximo 300 caracteres"
    throw Errors.validation([{ property: "question", message }])
  }
  const majority = body.majority ?? "SIMPLE"
  if (majority !== "SIMPLE" && majority !== "QUALIFIED") {
    const message = "La mayoría no es válida"
    throw Errors.validation([{ property: "majority", message }])
  }
  const answers = parseAnswers(body.options)
  if (answers.messages.length > 0) {
    const details = answers.messages.map((message) => ({
      property: "options",
      message,
    }))
    throw Errors.validation(details)
  }
  return {
    question,
    majority,
    options: answers.options,
    secret: body.secret === true,
  }
}

// POST /assemblies/:id/agenda/:itemId/voting
export async function open(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  if (assembly.status !== "IN_PROGRESS") throw Errors.assemblyNotInProgress()
  const item = itemOf(assembly.id, ctx.params.itemId)
  if (!item) throw Errors.agendaItemNotExists()
  if (item.status !== "IN_PROGRESS") throw Errors.votingItemNotInProgress()
  // The planned question, once; or one the moderator writes now.
  const body = await ctx.body<{
    question?: unknown
    majority?: unknown
    options?: unknown
    secret?: unknown
    proposalId?: unknown
  }>()
  const live = liveQuestion(body)
  const vote = live ?? item.vote
  if (!vote) throw Errors.votingNoVote()
  // F5-03 (D-044): a proposal is voted with a question of its own.
  const proposalId =
    typeof body.proposalId === "string" ? body.proposalId : null
  if (proposalId) {
    if (!live) throw Errors.votingNoVote()
    const proposal = db().proposals.find(
      (p) => p.assemblyId === assembly.id && p.id === proposalId
    )
    if (!proposal) throw Errors.proposalNotExists()
    if (proposal.status === "WITHDRAWN") throw Errors.proposalWithdrawn()
    if (proposal.itemId !== item.id) throw Errors.proposalNotInItem()
  }
  const all = votingsOf(assembly.id)
  if (!live && all.some((v) => v.itemId === item.id && v.planned)) {
    throw Errors.votingAlreadyHeld()
  }
  if (all.some((v) => v.closedAt === null)) throw Errors.votingAlreadyOpen()
  const quorum = quorumOf(assembly)
  if (!quorum.reached) throw Errors.votingNoQuorum(quorumSummary(quorum))

  const now = Date.now()
  const check = currentOf(assembly, now) ?? openCheck(assembly, user, now)
  const at = new Date(now).toISOString()
  const voting: MockVoting = {
    id: crypto.randomUUID(),
    assemblyId: assembly.id,
    itemId: item.id,
    planned: !live,
    verificationId: check.id,
    question: vote.question,
    majority: vote.majority,
    options: vote.options ?? [],
    secret: vote.secret ?? false,
    proposalId,
    basis:
      findCondominiumById(assembly.condominiumId)?.rules.votingBasis ??
      "COEFFICIENT",
    openedByName: `${user.firstName} ${user.lastName}`.trim(),
    openedAt: at,
    closedAt: null,
    closedByName: null,
    result: null,
  }
  db().votings.push(voting)
  liveChange(assembly.id, "voting")
  log(assembly, "VOTING_OPENED", user, at, item, {
    votingId: voting.id,
    question: voting.question,
    majority: voting.majority,
    options: voting.options,
    secret: voting.secret,
    proposalId: voting.proposalId,
    basis: voting.basis,
  })
  return {
    id: voting.id,
    message:
      (voting.secret ? "Votación secreta" : "Votación") +
      ` del punto ${item.position} abierta. Los asistentes ` +
      "confirman su presencia con el QR de la sala y votan desde el " +
      "celular.",
  }
}

function closedMessage(voting: MockVoting) {
  const result = voting.result
  if (result?.noQuorum) return "Votación cerrada sin quórum: no tiene efecto."
  if (voting.options.length > 0) {
    return result?.winner != null
      ? `Votación cerrada: ganó «${voting.options[result.winner]}».`
      : "Votación cerrada: ninguna opción alcanzó la mayoría."
  }
  return result?.approved
    ? "Votación cerrada: aprobado."
    : "Votación cerrada: no aprobado."
}

// POST /assemblies/:id/agenda/:itemId/voting/close
export async function closeNow(ctx: MockContext): Promise<IdResult> {
  const { assembly, user } = await load(ctx, "/asambleas/conducir")
  const voting = votingsOf(assembly.id).find(
    (v) => v.itemId === ctx.params.itemId && v.closedAt === null
  )
  if (!voting) throw Errors.votingNotOpen()
  closeVoting(assembly, voting, user)
  ctx.status = 200
  return {
    id: voting.id,
    message: closedMessage(voting),
  }
}
