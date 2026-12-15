import { Injectable } from '@/base/util/injectable'
import { filter, Subject, type Observable } from 'rxjs'

/**
 * What changed in an assembly (T-09, D-036). Screens of the assembly
 * (Conducir, mesa, proyectar) hear every topic; a pass only hears the
 * ones that can change what it shows.
 */
export type LiveTopic =
  | 'assembly' // status or agenda item started/finished
  | 'attendance' // desk registration, exit, return, device, confirmation
  | 'presence' // presence check opened or closed
  | 'voting' // voting opened or closed
  | 'ballot' // a ballot was cast

export interface LiveChange {
  assemblyId: string
  topic: LiveTopic
  /** Attendee subjects (`user:<id>` / `doc:<document>`) it concerns. */
  subjects?: string[]
}

/** Topics that every open pass must hear. */
const PASS_TOPICS: LiveTopic[] = ['assembly', 'presence', 'voting']

/** Whether a pass of `subject` must read itself again after `change`. */
export const concernsPass = (change: LiveChange, subject: string) =>
  PASS_TOPICS.includes(change.topic) ||
  (change.subjects ?? []).includes(subject)

/**
 * F3-12 (D-031) and T-09 (D-036): tells the open screens and passes of an
 * assembly that something changed, so they read the new state. The
 * WebSocket gateway (`LiveGateway`) delivers it. In memory: with several
 * backend instances it needs a shared channel (Redis pub/sub).
 */
@Injectable()
export class AssemblyLiveService {
  private readonly changes = new Subject<LiveChange>()

  notify(assemblyId: string, topic: LiveTopic, subjects?: string[]) {
    this.changes.next({ assemblyId, topic, subjects })
  }

  of(assemblyId: string): Observable<LiveChange> {
    return this.changes.pipe(
      filter((change) => change.assemblyId === assemblyId),
    )
  }
}
