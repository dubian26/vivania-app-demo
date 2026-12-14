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
import { AssemblyLiveService } from './assembly-live.service'
import { AttendeeQrService } from './attendee-qr.service'
import type {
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
      const bound = await this.attendeeRepository.bindDevice(
        attendee.id,
        hash,
        new Date(),
      )
      device = bound ? 'THIS' : 'OTHER'
      attendee = await this.attendeeRepository.findById(
        assembly.id,
        attendee.id,
      )
      this.live.notify(assembly.id)
    }
    return { input, assembly, attendee, device }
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
    await this.verificationRepository.confirm(open.id, attendee.id, now)
    // Whoever was absent counts again from this confirmation (F3-07).
    if (attendee.absentSince) {
      await this.attendeeRepository.setAbsent([attendee.id], null)
    }
    this.live.notify(assembly.id)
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
  ) { }

  async handle(request: LeaveByPassCommand): Promise<IdResult> {
    const { assembly, attendee, device } = await this.passService.load(
      request.input,
    )
    if (!attendee) throw DeskError.NotRegistered()
    if (device !== 'THIS') throw VerificationError.OtherDevice()
    if (!DESK_STATUSES.includes(assembly.status)) throw DeskError.Closed()
    if (attendee.leftAt) throw DeskError.NotPresent()
    await this.attendeeRepository.saveMove({
      id: randomUUID(),
      attendeeId: attendee.id,
      assemblyId: assembly.id,
      kind: 'LEFT',
      byUserId: attendee.userId ?? attendee.subject,
      byName: attendee.fullName,
      selfService: true,
      at: new Date(),
    })
    this.live.notify(assembly.id)
    return {
      id: attendee.id,
      message:
        'Registramos tu salida. Si vuelves, pasa por la mesa de registro.',
    }
  }
}
