import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { DeskError } from '@/domain/assembly/desk-error'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService, userActor } from './audit.service'
import { DeskService } from './desk.service'
import type { ReleaseDeviceCommand } from './release-device.command'

/**
 * F3-13 (D-032): the person changed phone; the desk frees the pass and
 * the next device that opens it keeps it.
 */
@Injectable()
export class ReleaseDeviceHandler
  implements RequestHandler<ReleaseDeviceCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly deskService: DeskService,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly authService: AuthService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: ReleaseDeviceCommand): Promise<IdResult> {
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
    await this.txManager.run(async () => {
      await this.attendeeRepository.releaseDevice(attendee.id)
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'DEVICE_RELEASED',
        at: new Date(),
        actor: userActor(this.authService.currentUser()),
        attendee,
        deviceHash: attendee.deviceHash,
      })
    })
    this.live.notify(assembly.id, 'attendance', [
      attendee.subject,
    ])
    return {
      id: attendee.id,
      message:
        `Dispositivo de ${attendee.fullName} liberado: el próximo ` +
        'celular que abra su pase queda activo.',
    }
  }
}
