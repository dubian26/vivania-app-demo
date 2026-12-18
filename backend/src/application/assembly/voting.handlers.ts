import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { quorumSummary } from '@/domain/assembly/quorum'
import type { Voting, VotingResult } from '@/domain/assembly/voting'
import { VotingError } from '@/domain/assembly/voting-error'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { DEFAULT_RULES } from '@/domain/condominium/condominium'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { randomUUID } from 'node:crypto'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { ProposalError } from '@/domain/assembly/proposal-error'
import { ProposalRepository } from '@/domain/assembly/proposal-repository'
import { agendaItemRefSchema, voteAnswersSchema } from './agenda.schema'
import { MAJORITY_TYPES } from '@/domain/assembly/agenda-item'
import { z } from 'zod'
import { newAssemblyEvent } from './assembly-conduct'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService } from './audit.service'
import { QuorumService } from './quorum.service'
import { VerificationAccess } from './verification.handlers'
import { VerificationService } from './verification.service'
import type {
  CloseVotingCommand,
  ListVotingsQuery,
  OpenVotingCommand,
  VotingView,
} from './voting.commands'
import { VotingService } from './voting.service'

const openVotingSchema = agendaItemRefSchema.extend({
  question: z
    .string()
    .trim()
    .min(5, 'Escribe la pregunta (mínimo 5 caracteres)')
    .max(300, 'La pregunta admite máximo 300 caracteres')
    .optional(),
  majority: z
    .enum(MAJORITY_TYPES, { message: 'La mayoría no es válida' })
    .optional(),
  options: voteAnswersSchema,
  secret: z.boolean().optional(),
  proposalId: uuidCheck().optional(),
})

/**
 * F3-09/F3-10 (D-033): opens a vote in the item being treated: its
 * planned question (once) or one the moderator writes now. Needs
 * quorum; launches a presence check with it (D-005), or reuses the one
 * already open.
 */
@Injectable()
export class OpenVotingHandler
  implements RequestHandler<OpenVotingCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: VerificationAccess,
    private readonly agendaRepository: AgendaRepository,
    private readonly votingRepository: VotingRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly quorumService: QuorumService,
    private readonly verificationService: VerificationService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
    private readonly live: AssemblyLiveService,
    private readonly proposalRepository: ProposalRepository,
  ) { }

  async handle(request: OpenVotingCommand): Promise<IdResult> {
    const input = this.validator.parse(openVotingSchema, {
      assemblyId: request.input.assemblyId,
      id: request.input.itemId,
      question: request.input.question,
      majority: request.input.majority,
      options: request.input.options,
      secret: request.input.secret,
      proposalId: request.input.proposalId,
    })
    const assembly = await this.access.load(
      input.assemblyId,
      '/asambleas/conducir',
    )
    if (assembly.status !== 'IN_PROGRESS') throw AssemblyError.NotInProgress()
    const item = await this.agendaRepository.findById(assembly.id, input.id)
    if (!item) throw AssemblyError.AgendaItemNotExists()
    if (item.status !== 'IN_PROGRESS') throw VotingError.ItemNotInProgress()
    // The planned question, once; or one the moderator writes now.
    const live = input.question
      ? {
          question: input.question,
          majority: input.majority ?? 'SIMPLE',
          options: input.options,
          secret: input.secret ?? false,
        }
      : null
    const vote = live ?? item.vote
    if (!vote) throw VotingError.NoVote()
    // F5-03 (D-044): a proposal is voted with a question of its own.
    if (input.proposalId) {
      if (!live) throw VotingError.NoVote()
      const proposal = await this.proposalRepository.findById(
        assembly.id,
        input.proposalId,
      )
      if (!proposal) throw ProposalError.NotExists()
      if (proposal.status === 'WITHDRAWN') throw ProposalError.Withdrawn()
      if (proposal.itemId !== item.id) throw ProposalError.NotInItem()
    }
    const list = await this.votingRepository.listByAssembly(assembly.id)
    if (
      !live &&
      list.some((voting) => voting.itemId === item.id && voting.planned)
    ) {
      throw VotingError.AlreadyHeld()
    }
    if (list.some((voting) => voting.closedAt === null)) {
      throw VotingError.AlreadyOpen()
    }
    const quorum = await this.quorumService.of(assembly)
    if (!quorum.reached) throw VotingError.NoQuorum(quorumSummary(quorum))

    const user = this.authService.currentUser()
    const now = new Date()
    const check =
      (await this.verificationService.current(assembly, now)) ??
      (await this.verificationService.open(assembly, user, now))
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    const rules = condominium?.rules() ?? DEFAULT_RULES
    const voting: Voting = {
      id: randomUUID(),
      assemblyId: assembly.id,
      itemId: item.id,
      planned: !live,
      verificationId: check.id,
      question: vote.question,
      majority: vote.majority,
      options: vote.options ?? [],
      secret: vote.secret ?? false,
      proposalId: input.proposalId ?? null,
      basis: rules.votingBasis,
      openedBy: user.id,
      openedByName: `${user.firstName} ${user.lastName}`.trim(),
      openedAt: now,
      closedAt: null,
      closedByName: null,
      result: null,
    }
    const detail = {
      votingId: voting.id,
      question: voting.question,
      majority: voting.majority,
      options: voting.options,
      secret: voting.secret,
      proposalId: voting.proposalId,
      basis: voting.basis,
    }
    await this.txManager.run(async () => {
      await this.votingRepository.insert(voting)
      await this.audit.events(
        [newAssemblyEvent(assembly.id, 'VOTING_OPENED', user, now, item)],
        [detail],
      )
    })
    this.live.notify(assembly.id, 'voting')
    return {
      id: voting.id,
      message:
        (voting.secret ? 'Votación secreta' : 'Votación') +
        ` del punto ${item.position} abierta. Los asistentes ` +
        'confirman su presencia con el QR de la sala y votan desde el ' +
        'celular.',
    }
  }
}

const closedMessage = (
  voting: Voting,
  result: VotingResult | null,
) => {
  if (result?.noQuorum) {
    return 'Votación cerrada sin quórum: no tiene efecto.'
  }
  if (voting.options.length > 0) {
    return result?.winner != null
      ? `Votación cerrada: ganó «${voting.options[result.winner]}».`
      : 'Votación cerrada: ninguna opción alcanzó la mayoría.'
  }
  return result?.approved
    ? 'Votación cerrada: aprobado.'
    : 'Votación cerrada: no aprobado.'
}

/** F3-09 (D-033): closes the voting of the item and counts it. */
@Injectable()
export class CloseVotingHandler
  implements RequestHandler<CloseVotingCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: VerificationAccess,
    private readonly votingRepository: VotingRepository,
    private readonly votingService: VotingService,
  ) { }

  async handle(request: CloseVotingCommand): Promise<IdResult> {
    const input = this.validator.parse(agendaItemRefSchema, {
      assemblyId: request.input.assemblyId,
      id: request.input.itemId,
    })
    const assembly = await this.access.load(
      input.assemblyId,
      '/asambleas/conducir',
    )
    const list = await this.votingRepository.listByAssembly(assembly.id)
    const voting = list.find(
      (v) => v.itemId === input.id && v.closedAt === null,
    )
    if (!voting) throw VotingError.NotOpen()
    const closed = await this.votingService.close(
      assembly,
      voting,
      this.authService.currentUser(),
    )
    if (!closed) throw VotingError.NotOpen()
    const [result] = (await this.votingRepository.listByAssembly(assembly.id))
      .filter((v) => v.id === voting.id)
      .map((v) => v.result)
    return {
      id: voting.id,
      message: closedMessage(voting, result ?? null),
    }
  }
}

/** F3-09: votings of the assembly with their totals, oldest first. */
@Injectable()
export class ListVotingsHandler
  implements RequestHandler<ListVotingsQuery, VotingView[]> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly agendaRepository: AgendaRepository,
    private readonly votingRepository: VotingRepository,
  ) { }

  async handle(request: ListVotingsQuery): Promise<VotingView[]> {
    const assembly = await this.access.load(
      request.assemblyId,
      '/asambleas/acceso',
    )
    const items = new Map(
      (await this.agendaRepository.listByAssembly(assembly.id)).map(
        (item) => [item.id, item],
      ),
    )
    const list = await this.votingRepository.listByAssembly(assembly.id)
    return Promise.all(
      list.map(async (voting) => {
        const item = items.get(voting.itemId)
        const voters =
          voting.result?.voters ??
          (await this.votingRepository.listBallots(voting.id)).length
        return {
          id: voting.id,
          itemId: voting.itemId,
          itemPosition: item?.position ?? 0,
          itemTitle: item?.title ?? '',
          planned: voting.planned,
          question: voting.question,
          majority: voting.majority,
          options: voting.options,
          secret: voting.secret,
          proposalId: voting.proposalId,
          basis: voting.basis,
          openedByName: voting.openedByName,
          openedAt: voting.openedAt,
          closedAt: voting.closedAt,
          voters,
          result: voting.result,
        }
      }),
    )
  }
}
