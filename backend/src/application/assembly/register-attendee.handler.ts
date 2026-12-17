import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { DeskError } from '@/domain/assembly/desk-error'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { randomUUID } from 'node:crypto'
import { deskInputSchema } from './desk.schema'
import { AssemblyLiveService } from './assembly-live.service'
import { AuditService, auditUnits, userActor } from './audit.service'
import { DeskService } from './desk.service'
import type { RegisterAttendeeCommand } from './register-attendee.command'

const percent = (value: number) =>
  `${value.toLocaleString('es-CO', { maximumFractionDigits: 4 })} %`

/**
 * F3-01/F3-02/F3-03 (D-030): the person becomes "Registrada" with the
 * units still free. The database refuses a second registration of the
 * same person or unit, even from another desk.
 */
@Injectable()
export class RegisterAttendeeHandler
  implements RequestHandler<RegisterAttendeeCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly deskService: DeskService,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly live: AssemblyLiveService,
    private readonly audit: AuditService,
    private readonly txManager: TxManager,
  ) { }

  async handle(request: RegisterAttendeeCommand): Promise<IdResult> {
    const input = this.validator.parse(deskInputSchema, request.input)
    const { assembly, person, method, preview } =
      await this.deskService.prepare(input)
    if (preview.registered) {
      throw DeskError.AlreadyRegistered(preview.registered.registeredName)
    }
    if (!preview.canRegister) throw DeskError.NothingToRegister()

    const operator = this.authService.currentUser()
    const units = preview.units
      .filter((unit) => !unit.takenBy)
      .map((unit) => ({
        rollUnitId: unit.rollUnitId,
        tower: unit.tower,
        number: unit.number,
        coefficient: unit.coefficient,
        proxyId: unit.proxyId,
        grantorName: unit.grantorName,
      }))
    const id = randomUUID()
    const at = new Date()
    const attendee = {
      id,
      assemblyId: assembly.id,
      subject: preview.subject,
      userId: person.userId,
      document: person.document,
      fullName: person.fullName,
      method,
      registeredBy: operator.id,
      registeredName: `${operator.firstName} ${operator.lastName}`.trim(),
      registeredAt: at,
      leftAt: null,
      absentSince: null,
      deviceHash: null,
      units,
    }
    await this.txManager.run(async () => {
      await this.attendeeRepository.insert(attendee)
      await this.audit.record({
        assemblyId: assembly.id,
        kind: 'CHECK_IN',
        at,
        actor: userActor(operator),
        attendee,
        detail: {
          method,
          document: person.document,
          coefficient: totalCoefficient(units),
          units: auditUnits(attendee),
        },
      })
    })
    this.live.notify(assembly.id, 'attendance', [
      preview.subject,
    ])

    const count = units.length === 1 ? '1 unidad' : `${units.length} unidades`
    return {
      id,
      message:
        `${person.fullName} quedó registrada con ${count} ` +
        `(${percent(totalCoefficient(units))}).`,
    }
  }
}
