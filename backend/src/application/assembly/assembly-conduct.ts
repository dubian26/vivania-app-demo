import type { UserInfo } from '@/base/models/user-info'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import type { AgendaItem } from '@/domain/assembly/agenda-item'
import { CONDUCT_STATUSES } from '@/domain/assembly/assembly'
import type {
  AssemblyEvent,
  AssemblyEventType,
} from '@/domain/assembly/assembly-event'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

export const transitionAssemblySchema = z.object({
  id: uuidCheck(),
  status: z.enum(CONDUCT_STATUSES, {
    message: 'El estado de la asamblea no es válido',
  }),
})

/** F3-08: a log entry made by the user of the request. */
export function newAssemblyEvent(
  assemblyId: string,
  type: AssemblyEventType,
  user: UserInfo,
  at: Date,
  item?: AgendaItem,
): AssemblyEvent {
  const name = `${user.firstName} ${user.lastName}`.trim()
  return {
    id: randomUUID(),
    assemblyId,
    type,
    itemId: item?.id ?? null,
    itemTitle: item?.title ?? null,
    userId: user.id,
    userName: name.slice(0, 101) || user.email,
    at,
  }
}
