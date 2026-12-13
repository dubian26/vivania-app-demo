import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { Injectable } from '@/base/util/injectable'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { unitLabel } from '@/domain/assembly/desk'
import { deskSearchSchema } from './desk.schema'
import { DeskService } from './desk.service'
import type { DeskCandidate, SearchDeskQuery } from './search-desk.query'

const MAX_RESULTS = 20

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

/**
 * F3-02 (D-007): manual back-up. Finds owners by unit ("1-502" or "502")
 * or name, and proxy holders by name or identity document.
 */
@Injectable()
export class SearchDeskHandler
  implements RequestHandler<SearchDeskQuery, DeskCandidate[]> {
  constructor(
    private readonly validator: Validator,
    private readonly deskService: DeskService,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly attendeeRepository: AttendeeRepository,
  ) { }

  async handle(request: SearchDeskQuery): Promise<DeskCandidate[]> {
    const input = this.validator.parse(deskSearchSchema, request.input)
    const assembly = await this.deskService.openAssembly(input.assemblyId)
    const q = normalize(input.q)

    const roll = await this.rollRepository.listRoll(assembly.id)
    const proxies = (
      await this.proxyRepository.listByAssembly(assembly.id)
    ).filter((proxy) => proxy.isActive)
    const attendees = await this.attendeeRepository.listByAssembly(
      assembly.id,
    )
    const registered = new Set(attendees.map((a) => a.subject))
    const found = new Map<string, DeskCandidate>()
    const add = (subject: string, fullName: string, detail: string) => {
      const current = found.get(subject)
      if (current) {
        if (!current.detail.includes(detail)) {
          current.detail = `${current.detail} · ${detail}`
        }
        return
      }
      found.set(subject, {
        subject,
        fullName,
        detail,
        registered: registered.has(subject),
      })
    }

    for (const unit of roll) {
      // "1-502", "torre 1-502" or just "502".
      const compact = `${unit.tower}-${unit.number}`
      const unitMatch =
        normalize(compact).includes(q) || normalize(unit.number) === q
      const label = unitLabel(unit)
      for (const owner of unit.owners) {
        if (unitMatch || normalize(owner.fullName).includes(q)) {
          add(`user:${owner.userId}`, owner.fullName, `Unidad ${label}`)
        }
      }
    }
    for (const proxy of proxies) {
      const { holder } = proxy
      const holderMatch =
        normalize(holder.name).includes(q) || holder.document.includes(q)
      const grantorMatch = found.has(`user:${proxy.grantorUserId}`)
      if (!holderMatch && !grantorMatch) continue
      const subject = holder.userId
        ? `user:${holder.userId}`
        : `doc:${holder.document}`
      const grantor = proxy.toDB().grantorName
      add(subject, holder.name, `Apoderado de ${grantor}`)
    }
    return [...found.values()].slice(0, MAX_RESULTS)
  }
}
