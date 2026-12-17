import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { isPresent } from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { randomUUID } from 'node:crypto'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService, userActor } from './audit.service'
import { DeskService } from './desk.service'
import type { MoveAttendeeCommand } from './move-attendee.command'

/**
 * F3-05 (D-031): the desk records that a person left the room (their
 * units leave the quorum) or came back. Each move is kept for the
 * minutes.
 */
@Injectable()
export class MoveAttendeeHandler
  implements RequestHandler<MoveAttendeeCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly deskService: DeskService,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: MoveAttendeeCommand): Promise<IdResult> {
    const { kind } = request.input
    const assemblyId = this.validator.parse(
      uuidCheck(),
      request.input.assemblyId,
    )
    const attendeeId = this.validator.parse(
      uuidCheck(),
      request.input.attendeeId,
    )
    const assembly = await this.deskService.openAssembly(assemblyId)
    const attendee = await this.attendeeRepository.findById(
      assembly.id,
      attendeeId,
    )
    if (!attendee) throw DeskError.AttendeeNotFound()
    if (kind === 'LEFT' && !isPresent(attendee)) throw DeskError.NotPresent()
    if (kind === 'RETURNED' && isPresent(attendee)) throw DeskError.NotLeft()

    const operator = this.authService.currentUser()
    const at = new Date()
    await this.txManager.run(async () => {
      await this.attendeeRepository.saveMove({
        id: randomUUID(),
        attendeeId: attendee.id,
        assemblyId: assembly.id,
        kind,
        byUserId: operator.id,
        byName: `${operator.firstName} ${operator.lastName}`.trim(),
        selfService: false,
        at,
      })
      await this.audit.record({
        assemblyId: assembly.id,
        kind,
        at,
        actor: userActor(operator),
        attendee,
        detail: { selfService: false },
      })
    })
    this.live.notify(assembly.id, 'attendance', [
      attendee.subject,
    ])

    return {
      id: attendee.id,
      message:
        kind === 'LEFT'
          ? `Salida de ${attendee.fullName} registrada: su coeficiente ` +
            'ya no cuenta para el quórum.'
          : `${attendee.fullName} volvió a la sala.`,
    }
  }
}
