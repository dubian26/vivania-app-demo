import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { ProposalError } from '@/domain/assembly/proposal-error'
import { ProposalRepository } from '@/domain/assembly/proposal-repository'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { newAssemblyEvent } from './assembly-conduct'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService } from './audit.service'
import type {
  CreateProposalCommand,
  ListProposalsQuery,
  ProposalView,
  WithdrawProposalCommand,
} from './proposal.commands'
import { VerificationAccess } from './verification.handlers'

const createProposalSchema = z.object({
  assemblyId: uuidCheck(),
  title: z
    .string()
    .trim()
    .min(3, 'Escribe la proposición (mínimo 3 caracteres)')
    .max(200, 'La proposición admite máximo 200 caracteres'),
  description: z
    .string()
    .trim()
    .max(1000, 'El detalle admite máximo 1000 caracteres')
    .nullish()
    .transform((value) => value || null),
  proposerName: z
    .string()
    .trim()
    .min(3, 'Escribe quién la propone')
    .max(120, 'El nombre admite máximo 120 caracteres'),
})

const proposalRefSchema = z.object({
  assemblyId: uuidCheck(),
  id: uuidCheck(),
})

/**
 * F5-03 (D-044): the moderator records a proposal raised in the room,
 * in the item being treated (usually «Proposiciones y varios»).
 */
@Injectable()
export class CreateProposalHandler
  implements RequestHandler<CreateProposalCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: VerificationAccess,
    private readonly agendaRepository: AgendaRepository,
    private readonly proposalRepository: ProposalRepository,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
    private readonly live: AssemblyLiveService,
  ) { }

  async handle(request: CreateProposalCommand): Promise<IdResult> {
    const input = this.validator.parse(createProposalSchema, request.input)
    const assembly = await this.access.load(
      input.assemblyId,
      '/asambleas/conducir',
    )
    if (assembly.status !== 'IN_PROGRESS') throw AssemblyError.NotInProgress()
    const items = await this.agendaRepository.listByAssembly(assembly.id)
    const item = items.find((entry) => entry.status === 'IN_PROGRESS')
    if (!item) throw ProposalError.NoItemInProgress()
    const user = this.authService.currentUser()
    const now = new Date()
    const name = `${user.firstName} ${user.lastName}`.trim()
    const proposal = await this.txManager.run(async () => {
      const saved = await this.proposalRepository.insert({
        id: randomUUID(),
        assemblyId: assembly.id,
        itemId: item.id,
        title: input.title,
        description: input.description,
        proposerName: input.proposerName,
        status: 'RECORDED',
        createdByName: name.slice(0, 101) || user.email,
        createdAt: now,
        withdrawnAt: null,
      })
      await this.audit.events(
        [newAssemblyEvent(assembly.id, 'PROPOSAL_ADDED', user, now, item)],
        [
          {
            proposalId: saved.id,
            number: saved.number,
            title: saved.title,
            description: saved.description,
            proposerName: saved.proposerName,
          },
        ],
      )
      return saved
    })
    this.live.notify(assembly.id, 'assembly')
    return {
      id: proposal.id,
      message: `Proposición ${proposal.number} registrada.`,
    }
  }
}

/** F5-03: withdrawn while it has not been put to a vote. */
@Injectable()
export class WithdrawProposalHandler
  implements RequestHandler<WithdrawProposalCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly access: VerificationAccess,
    private readonly agendaRepository: AgendaRepository,
    private readonly proposalRepository: ProposalRepository,
    private readonly votingRepository: VotingRepository,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
    private readonly live: AssemblyLiveService,
  ) { }

  async handle(request: WithdrawProposalCommand): Promise<IdResult> {
    const input = this.validator.parse(proposalRefSchema, request.input)
    const assembly = await this.access.load(
      input.assemblyId,
      '/asambleas/conducir',
    )
    if (assembly.status !== 'IN_PROGRESS') throw AssemblyError.NotInProgress()
    const proposal = await this.proposalRepository.findById(
      assembly.id,
      input.id,
    )
    if (!proposal) throw ProposalError.NotExists()
    if (proposal.status === 'WITHDRAWN') throw ProposalError.Withdrawn()
    const votings = await this.votingRepository.listByAssembly(assembly.id)
    if (votings.some((voting) => voting.proposalId === proposal.id)) {
      throw ProposalError.AlreadyVoted()
    }
    const item = await this.agendaRepository.findById(
      assembly.id,
      proposal.itemId,
    )
    const user = this.authService.currentUser()
    const now = new Date()
    await this.txManager.run(async () => {
      await this.proposalRepository.withdraw(proposal.id, now)
      await this.audit.events(
        [
          newAssemblyEvent(
            assembly.id,
            'PROPOSAL_WITHDRAWN',
            user,
            now,
            item ?? undefined,
          ),
        ],
        [
          {
            proposalId: proposal.id,
            number: proposal.number,
            title: proposal.title,
          },
        ],
      )
    })
    this.live.notify(assembly.id, 'assembly')
    return {
      id: proposal.id,
      message: `Proposición ${proposal.number} retirada.`,
    }
  }
}

/** F5-03: proposals of the assembly with the votings that decided them. */
@Injectable()
export class ListProposalsHandler
  implements RequestHandler<ListProposalsQuery, ProposalView[]> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly agendaRepository: AgendaRepository,
    private readonly proposalRepository: ProposalRepository,
    private readonly votingRepository: VotingRepository,
  ) { }

  async handle(request: ListProposalsQuery): Promise<ProposalView[]> {
    const assembly = await this.access.load(
      request.assemblyId,
      '/asambleas/acceso',
    )
    const items = new Map(
      (await this.agendaRepository.listByAssembly(assembly.id)).map(
        (item) => [item.id, item],
      ),
    )
    const votings = await this.votingRepository.listByAssembly(assembly.id)
    const list = await this.proposalRepository.listByAssembly(assembly.id)
    return list.map((proposal) => {
      const item = items.get(proposal.itemId)
      return {
        id: proposal.id,
        number: proposal.number,
        itemId: proposal.itemId,
        itemPosition: item?.position ?? 0,
        itemTitle: item?.title ?? '',
        title: proposal.title,
        description: proposal.description,
        proposerName: proposal.proposerName,
        status: proposal.status,
        createdByName: proposal.createdByName,
        createdAt: proposal.createdAt,
        withdrawnAt: proposal.withdrawnAt,
        votingIds: votings
          .filter((voting) => voting.proposalId === proposal.id)
          .map((voting) => voting.id),
      }
    })
  }
}
