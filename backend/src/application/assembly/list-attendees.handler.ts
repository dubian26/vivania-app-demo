import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { deskTotals, attendeeState } from '@/domain/assembly/desk'
import type {
  AttendeesResult,
  ListAttendeesQuery,
} from './list-attendees.query'

/** F3-01: people registered at the desk, newest first, with totals. */
@Injectable()
export class ListAttendeesHandler
  implements RequestHandler<ListAttendeesQuery, AttendeesResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly attendeeRepository: AttendeeRepository,
  ) { }

  async handle(request: ListAttendeesQuery): Promise<AttendeesResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/mesa')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()

    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    return {
      assemblyId: assembly.id,
      totals: deskTotals(attendees),
      attendees: attendees.map((attendee) => ({
        id: attendee.id,
        subject: attendee.subject,
        userId: attendee.userId,
        document: attendee.document,
        fullName: attendee.fullName,
        method: attendee.method,
        registeredName: attendee.registeredName,
        registeredAt: attendee.registeredAt,
        leftAt: attendee.leftAt,
        absentSince: attendee.absentSince,
        state: attendeeState(attendee),
        hasDevice: attendee.deviceHash !== null,
        units: attendee.units,
        coefficient: totalCoefficient(attendee.units),
      })),
    }
  }
}
