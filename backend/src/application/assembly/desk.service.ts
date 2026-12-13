import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import {
  DESK_STATUSES,
  deskEntitlement,
  deskPreview,
  parseSubjectKey,
  type CheckInMethod,
  type DeskPerson,
  type DeskSubject,
} from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { UserRepository } from '@/domain/user/user-repository'
import { AttendeeQrService } from './attendee-qr.service'

export interface DeskInput {
  assemblyId: string
  token?: string
  subject?: string
}

/**
 * F3-01/F3-02 (D-030): loads what the desk needs to show or register a
 * person: the assembly (open desk), who the person is, what they bring
 * and who is already registered.
 */
@Injectable()
export class DeskService {
  constructor(
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly attendeeRepository: AttendeeRepository,
    private readonly userRepository: UserRepository,
    private readonly qrService: AttendeeQrService,
  ) { }

  /** The assembly of the active condominium, with the desk open. */
  async openAssembly(assemblyId: string): Promise<Assembly> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/mesa')
    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
    if (!DESK_STATUSES.includes(assembly.status)) throw DeskError.Closed()
    return assembly
  }

  async prepare(input: DeskInput) {
    const assembly = await this.openAssembly(input.assemblyId)
    let subject: DeskSubject | null
    let method: CheckInMethod
    if (input.token) {
      const pass = this.qrService.verify(input.token)
      if (!pass) throw DeskError.InvalidQr()
      if (pass.assemblyId !== assembly.id) throw DeskError.OtherAssembly()
      subject = pass.subject
      method = 'QR'
    } else {
      subject = parseSubjectKey(input.subject ?? '')
      method = 'MANUAL'
    }
    if (!subject) throw DeskError.PersonNotFound()

    const roll = await this.rollRepository.listRoll(assembly.id)
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const person = await this.person(subject, proxies)
    const entitlement = deskEntitlement(roll, proxies, person)
    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    const preview = deskPreview(person, entitlement, attendees)
    const participates =
      entitlement.units.length > 0 ||
      entitlement.pending.length > 0 ||
      entitlement.delegatedTo !== null
    if (!participates) throw DeskError.PersonNotFound()
    return { assembly, person, method, preview }
  }

  private async person(
    subject: DeskSubject,
    proxies: Awaited<ReturnType<AssemblyProxyRepository['listByAssembly']>>,
  ): Promise<DeskPerson> {
    if (subject.kind === 'user') {
      const user = await this.userRepository.findById(subject.userId)
      if (!user) throw DeskError.PersonNotFound()
      return {
        subject,
        userId: user.id,
        email: user.email,
        document: null,
        fullName: user.fullName.trim(),
      }
    }
    const proxy = proxies.find(
      (p) => p.isActive && p.holder.document === subject.document,
    )
    if (!proxy) throw DeskError.PersonNotFound()
    return {
      subject,
      userId: null,
      email: null,
      document: subject.document,
      fullName: proxy.holder.name,
    }
  }
}
