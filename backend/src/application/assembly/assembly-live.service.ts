import { Injectable } from '@/base/util/injectable'
import { filter, interval, map, merge, of, Subject, type Observable } from 'rxjs'

/** Event sent to the browser: something changed, or the stream is up. */
export interface LiveMessage {
  type: 'ready' | 'change' | 'ping'
  data: { assemblyId: string; at: string }
}

/** Keeps proxies and load balancers from closing an idle stream. */
const PING_MS = 25_000

/**
 * F3-12 (D-031): tells the open screens of an assembly that its quorum,
 * status or agenda changed, so they read the new state. In memory: with
 * several backend instances it needs a shared channel (Redis pub/sub).
 */
@Injectable()
export class AssemblyLiveService {
  private readonly changes = new Subject<string>()

  notify(assemblyId: string) {
    this.changes.next(assemblyId)
  }

  stream(assemblyId: string): Observable<LiveMessage> {
    const message = (type: LiveMessage['type']): LiveMessage => ({
      type,
      data: { assemblyId, at: new Date().toISOString() },
    })
    return merge(
      of(message('ready')),
      this.changes.pipe(
        filter((id) => id === assemblyId),
        map(() => message('change')),
      ),
      interval(PING_MS).pipe(map(() => message('ping'))),
    )
  }
}
