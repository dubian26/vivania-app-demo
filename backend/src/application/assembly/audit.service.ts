import type { UserInfo } from '@/base/models/user-info'
import { ContextStorage } from '@/base/util/context-storage'
import { Injectable } from '@/base/util/injectable'
import type { AssemblyEvent } from '@/domain/assembly/assembly-event'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import {
  SYSTEM_ACTOR,
  type AuditDetail,
  type AuditDraft,
  type AuditKind,
} from '@/domain/assembly/audit'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import type { Attendee } from '@/domain/assembly/desk'

/** Who did it: a user of the platform, the person on the pass, or none. */
export interface AuditActor {
  id: string | null
  name: string
}

export interface AuditInput {
  assemblyId: string
  kind: AuditKind
  at: Date
  actor: AuditActor | null
  attendee?: Pick<Attendee, 'id' | 'fullName'> | null
  deviceHash?: string | null
  detail?: AuditDetail
}

export const userActor = (user: UserInfo): AuditActor => {
  const name = `${user.firstName} ${user.lastName}`.trim()
  return { id: user.id, name: name.slice(0, 101) || user.email }
}

/** The person on the pass acts for themselves (F3-13). */
export const attendeeActor = (attendee: Attendee): AuditActor => ({
  id: attendee.userId,
  name: attendee.fullName,
})

/** Units an attendee brings, as the trail keeps them. */
export const auditUnits = (attendee: Pick<Attendee, 'units'>) =>
  attendee.units.map((unit) => ({
    unit: `${unit.tower}-${unit.number}`,
    coefficient: unit.coefficient,
    grantor: unit.grantorName,
  }))

/**
 * F4-04 (D-039): appends to the audit trail of an assembly with the
 * browser of the request. Call it inside the same transaction as the
 * change it records, so neither is kept without the other.
 */
@Injectable()
export class AuditService {
  constructor(
    private readonly repository: AuditRepository,
    private readonly eventRepository: AssemblyEventRepository,
    private readonly contextStorage: ContextStorage,
  ) { }

  async record(input: AuditInput): Promise<void> {
    const draft: AuditDraft = {
      assemblyId: input.assemblyId,
      kind: input.kind,
      at: input.at,
      actorId: input.actor?.id ?? null,
      actorName: input.actor?.name ?? SYSTEM_ACTOR,
      attendeeId: input.attendee?.id ?? null,
      attendeeName: input.attendee?.fullName ?? null,
      deviceHash: input.deviceHash ?? null,
      userAgent: this.contextStorage.get()?.userAgent ?? null,
      detail: input.detail ?? {},
    }
    await this.repository.append(draft)
  }

  /**
   * Saves log events (F3-08) and mirrors each one in the trail. Details
   * go by event index (e.g. the result of a closed voting).
   */
  async events(
    events: AssemblyEvent[],
    details: AuditDetail[] = [],
  ): Promise<void> {
    await this.eventRepository.insertMany(events)
    for (const [index, event] of events.entries()) {
      const detail: AuditDetail = { ...details[index] }
      if (event.itemTitle) detail.item = event.itemTitle
      await this.record({
        assemblyId: event.assemblyId,
        kind: event.type,
        at: event.at,
        actor: { id: event.userId, name: event.userName },
        detail,
      })
    }
  }
}
