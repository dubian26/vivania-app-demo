import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { DESK_STATUSES, isPresent, subjectKey } from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { randomUUID } from 'node:crypto'
import { AssemblyLiveService } from './assembly-live.service'
import type { LeaveMyAssemblyCommand } from './leave-my-assembly.command'
import { loadMyAssembly } from './my-assembly-access'

/**
 * F3-05 (D-031): "Me retiro" from «Mis asambleas». The person leaves the
 * quorum; to come back they go through the desk again.
 */
@Injectable()
export class LeaveMyAssemblyHandler
  implements RequestHandler<LeaveMyAssemblyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
  ) { }

  async handle(request: LeaveMyAssemblyCommand): Promise<IdResult> {
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)
    const { assembly } = await loadMyAssembly(
      {
        authService: this.authService,
        assemblyRepository: this.assemblyRepository,
        rollRepository: this.rollRepository,
        proxyRepository: this.proxyRepository,
      },
      assemblyId,
    )
    if (!DESK_STATUSES.includes(assembly.status)) throw DeskError.Closed()
    const user = this.authService.currentUser()
    const attendee = await this.attendeeRepository.findBySubject(
      assembly.id,
      subjectKey({ kind: 'user', userId: user.id }),
    )
    if (!attendee) throw DeskError.NotRegistered()
    if (!isPresent(attendee)) throw DeskError.NotPresent()

    await this.attendeeRepository.saveMove({
      id: randomUUID(),
      attendeeId: attendee.id,
      assemblyId: assembly.id,
      kind: 'LEFT',
      byUserId: user.id,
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
