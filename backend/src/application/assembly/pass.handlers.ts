import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import {
  attendeeState,
  DESK_STATUSES,
  subjectKey,
  type Attendee,
} from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { isValidCode } from '@/domain/assembly/verification'
import { VerificationError } from '@/domain/assembly/verification-error'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import {
  VOTE_OPTIONS,
  type VoteOption,
} from '@/domain/assembly/agenda-item'
import {
  cannotVote,
  validChoice,
  weightOf,
  type CannotVote,
} from '@/domain/assembly/voting'
import { VotingError } from '@/domain/assembly/voting-error'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { VotingService } from './voting.service'
import type { AuditDetail } from '@/domain/assembly/audit'
import { AssemblyLiveService } from './assembly-live.service'
import { AttendeeQrService } from './attendee-qr.service'
import { attendeeActor, AuditService, auditUnits } from './audit.service'
import type {
  CastVoteCommand,
  ConfirmPresenceCommand,
  GetPassQuery,
  LeaveByPassCommand,
  PassDevice,
  PassInput,
  PassResult,
} from './pass.commands'
import { VerificationService } from './verification.service'

const passSchema = z.object({
  token: z.string().trim().min(10).max(2000),
  deviceKey: z.string().trim().min(16).max(100),
  code: z.string().trim().max(40).optional(),
  votingId: uuidCheck().optional(),
  choice: z
    .enum([...VOTE_OPTIONS, 'OPTION'], { message: 'Elige una respuesta' })
    .optional(),
  option: z.number().int().min(0).max(20).optional(),
})

const hashOf = (deviceKey: string) =>
  createHash('sha256').update(deviceKey).digest('hex')

interface LoadedPass {
  assembly: Assembly
  attendee: Attendee | null
  device: PassDevice
}

/**
 * F3-13 (D-032): the personal pass (QR token) used from a phone, with or
 * without a session. The first device that opens it after the desk
 * registration keeps it; any other one is told so.
 */
@Injectable()
export class PassService {
  constructor(
    private readonly validator: Validator,
    private readonly qrService: AttendeeQrService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async load(raw: PassInput): Promise<LoadedPass & { input: PassInput }> {
    const input = this.validator.parse(passSchema, raw)
    const pass = this.qrService.verify(input.token)
    if (!pass) throw DeskError.InvalidQr()
    const assembly = await this.assemblyRepository.findForPass(
      pass.assemblyId,
    )
    if (!assembly) throw DeskError.InvalidQr()
    let attendee = await this.attendeeRepository.findBySubject(
      assembly.id,
      subjectKey(pass.subject),
    )
    const hash = hashOf(input.deviceKey)
    let device: PassDevice = 'NONE'
    if (attendee?.deviceHash) {
      device = attendee.deviceHash === hash ? 'THIS' : 'OTHER'
    } else if (attendee && DESK_STATUSES.includes(assembly.status)) {
      const holder = attendee
      const bound = await this.txManager.run(async () => {
        const at = new Date()
        const done = await this.attendeeRepository.bindDevice(
          holder.id,
          hash,
          at,
        )
        if (!done) return false
        await this.audit.record({
          assemblyId: assembly.id,
          kind: 'DEVICE_BOUND',
          at,
          actor: attendeeActor(holder),
          attendee: holder,
          deviceHash: hash,
        })
        return true
      })
      device = bound ? 'THIS' : 'OTHER'
      attendee = await this.attendeeRepository.findById(
        assembly.id,
        attendee.id,
      )
      this.live.notify(assembly.id, 'attendance', [
        subjectKey(pass.subject),
      ])
    }
    return { input, assembly, attendee, device }
  }
}

/**
 * F3-09 (D-033): the open voting as one attendee sees it. The presence
 * check is read first: closing an expired one may make them absent.
 */
@Injectable()
export class PassVotingService {
  constructor(
    private readonly votingService: VotingService,
    private readonly votingRepository: VotingRepository,
    private readonly verificationService: VerificationService,
    private readonly verificationRepository: VerificationRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly agendaRepository: AgendaRepository,
  ) { }

  async of(
    assembly: Assembly,
    attendee: Attendee,
    device: PassDevice,
    now = new Date(),
  ) {
    const voting = await this.votingService.open(assembly)
    if (!voting) return null
    const check = await this.verificationService.current(assembly, now)
    const fresh =
      (await this.attendeeRepository.findById(assembly.id, attendee.id)) ??
      attendee
    const ballots = await this.votingRepository.listBallots(voting.id)
    const mine = ballots.find((ballot) => ballot.attendeeId === fresh.id)
    const ownCheck = check && check.id === voting.verificationId
    const confirmed = ownCheck
      ? (await this.verificationRepository.confirmedIds(check.id)).has(
          fresh.id,
        )
      : false
    const reason: CannotVote | null = cannotVote({
      attendee: fresh,
      deviceIsThis: device === 'THIS',
      voted: mine !== undefined,
      checkOpenedAt: ownCheck ? check.openedAt : null,
      confirmedCheck: confirmed,
    })
    const item = await this.agendaRepository.findById(
      assembly.id,
      voting.itemId,
    )
    return {
      voting,
      attendee: fresh,
      reason,
      view: {
        id: voting.id,
        itemPosition: item?.position ?? 0,
        itemTitle: item?.title ?? '',
        question: voting.question,
        majority: voting.majority,
        options: voting.options,
        secret: voting.secret,
        choice: mine?.choice ?? null,
        option: mine?.option ?? null,
        cannotVote: reason,
      },
    }
  }
}

/** F3-13/F3-07: state of the pass on this device. */
@Injectable()
export class GetPassHandler
  implements RequestHandler<GetPassQuery, PassResult> {
  constructor(
    private readonly passService: PassService,
    private readonly verificationService: VerificationService,
    private readonly verificationRepository: VerificationRepository,
    private readonly passVoting: PassVotingService,
  ) { }

  async handle(request: GetPassQuery): Promise<PassResult> {
    const { assembly, attendee, device } = await this.passService.load(
      request.input,
    )
    const state = attendee ? attendeeState(attendee) : 'NOT_REGISTERED'
    const open = attendee
      ? await this.verificationService.current(assembly)
      : null
    const confirmed = open
      ? (await this.verificationRepository.confirmedIds(open.id)).has(
          attendee!.id,
        )
      : false
    return {
      assemblyId: assembly.id,
      type: assembly.type,
      scheduledAt: assembly.scheduledAt,
      location: assembly.location,
      status: assembly.status,
      fullName: attendee?.fullName ?? null,
      state,
      device,
      verification: open && {
        id: open.id,
        number: open.number,
        closesAt: open.closesAt,
        confirmed,
      },
      canLeave:
        device === 'THIS' &&
        state !== 'LEFT' &&
        DESK_STATUSES.includes(assembly.status),
      voting: attendee
        ? ((await this.passVoting.of(assembly, attendee, device))?.view ??
          null)
        : null,
    }
  }
}

/** F3-06 (D-032): confirms presence with the code of the room QR. */
@Injectable()
export class ConfirmPresenceHandler
  implements RequestHandler<ConfirmPresenceCommand, IdResult> {
  constructor(
    private readonly passService: PassService,
    private readonly verificationService: VerificationService,
    private readonly verificationRepository: VerificationRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: ConfirmPresenceCommand): Promise<IdResult> {
    const { input, assembly, attendee, device } =
      await this.passService.load(request.input)
    if (!attendee) throw DeskError.NotRegistered()
    if (device !== 'THIS') throw VerificationError.OtherDevice()
    if (attendee.leftAt) throw VerificationError.Left()
    const now = new Date()
    const open = await this.verificationService.current(assembly, now)
    if (!open) throw VerificationError.NotOpen()
    if (!isValidCode(open, input.code ?? '', now)) {
      throw VerificationError.InvalidCode()
    }
    await this.txManager.run(async () => {
      await this.verificationRepository.confirm(open.id, attendee.id, now)
      // Whoever was absent counts again from this confirmation (F3-07).
      if (attendee.absentSince) {
        await this.attendeeRepository.setAbsent([attendee.id], null)
      }
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'PRESENCE_CONFIRMED',
        at: now,
        actor: attendeeActor(attendee),
        attendee,
        deviceHash: attendee.deviceHash,
        detail: {
          verificationId: open.id,
          number: open.number,
          wasAbsent: attendee.absentSince !== null,
        },
      })
    })
    this.live.notify(assembly.id, 'attendance', [
      attendee.subject,
    ])
    return { id: open.id, message: 'Presencia confirmada. ¡Gracias!' }
  }
}

/** F3-05: «Me retiro» from the pass, only on its device. */
@Injectable()
export class LeaveByPassHandler
  implements RequestHandler<LeaveByPassCommand, IdResult> {
  constructor(
    private readonly passService: PassService,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: LeaveByPassCommand): Promise<IdResult> {
    const { assembly, attendee, device } = await this.passService.load(
      request.input,
    )
    if (!attendee) throw DeskError.NotRegistered()
    if (device !== 'THIS') throw VerificationError.OtherDevice()
    if (!DESK_STATUSES.includes(assembly.status)) throw DeskError.Closed()
    if (attendee.leftAt) throw DeskError.NotPresent()
    const at = new Date()
    await this.txManager.run(async () => {
      await this.attendeeRepository.saveMove({
        id: randomUUID(),
        attendeeId: attendee.id,
        assemblyId: assembly.id,
        kind: 'LEFT',
        byUserId: attendee.userId ?? attendee.subject,
        byName: attendee.fullName,
        selfService: true,
        at,
      })
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'LEFT',
        at,
        actor: attendeeActor(attendee),
        attendee,
        deviceHash: attendee.deviceHash,
        detail: { selfService: true },
      })
    })
    this.live.notify(assembly.id, 'attendance', [
      attendee.subject,
    ])
    return {
      id: attendee.id,
      message:
        'Registramos tu salida. Si vuelves, pasa por la mesa de registro.',
    }
  }
}

const CHOICE_LABELS: Record<VoteOption, string> = {
  YES: 'Sí',
  NO: 'No',
  ABSTAIN: 'Abstención',
}

/** F3-09 (D-033): one vote per person and voting, never changed. */
@Injectable()
export class CastVoteHandler
  implements RequestHandler<CastVoteCommand, IdResult> {
  constructor(
    private readonly passService: PassService,
    private readonly passVoting: PassVotingService,
    private readonly votingRepository: VotingRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: CastVoteCommand): Promise<IdResult> {
    const { input, assembly, attendee, device } =
      await this.passService.load(request.input)
    if (!attendee) throw DeskError.NotRegistered()
    if (!input.votingId || !input.choice) {
      throw VotingError.NotOpen()
    }
    const now = new Date()
    const open = await this.passVoting.of(assembly, attendee, device, now)
    if (!open || open.voting.id !== input.votingId) {
      throw VotingError.NotOpen()
    }
    const option = input.option ?? null
    if (!validChoice(open.voting, input.choice, option)) {
      throw VotingError.InvalidChoice()
    }
    switch (open.reason) {
      case 'OTHER_DEVICE':
        throw VerificationError.OtherDevice()
      case 'ALREADY_VOTED':
        throw VotingError.AlreadyVoted()
      case 'NOT_PRESENT':
        throw VotingError.NotPresent()
      case 'CONFIRM_FIRST':
        throw VotingError.ConfirmFirst()
    }
    const voter = open.attendee
    const vote = {
      choice: input.choice,
      option,
      coefficient: weightOf('COEFFICIENT', voter.units),
      units: voter.units.length,
    }
    // F5-02 (D-044): in a secret voting the ballot only says who voted;
    // the answer is stored apart, with no person and no time.
    const secret = open.voting.secret
    const ballot = {
      ...vote,
      id: randomUUID(),
      votingId: open.voting.id,
      attendeeId: voter.id,
      choice: secret ? null : vote.choice,
      option: secret ? null : vote.option,
      at: now,
    }
    const answer =
      input.choice === 'OPTION' && option !== null
        ? open.voting.options[option]
        : CHOICE_LABELS[input.choice as VoteOption]
    const detail: AuditDetail = secret
      ? { secret: true }
      : { choice: ballot.choice, option: ballot.option, answer }
    await this.txManager.run(async () => {
      await this.votingRepository.insertBallot(
        ballot,
        secret
          ? { ...vote, id: randomUUID(), votingId: open.voting.id }
          : undefined,
      )
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'BALLOT',
        at: now,
        actor: attendeeActor(voter),
        attendee: voter,
        deviceHash: voter.deviceHash,
        detail: {
          votingId: ballot.votingId,
          question: open.voting.question,
          ...detail,
          coefficient: ballot.coefficient,
          units: auditUnits(voter),
        },
      })
    })
    this.live.notify(assembly.id, 'ballot', [
      open.attendee.subject,
    ])
    return {
      id: open.voting.id,
      message:
        (secret ? 'Voto secreto registrado: ' : 'Voto registrado: ') +
        (input.choice === 'OPTION' ? `«${answer}».` : `${answer}.`),
    }
  }
}
