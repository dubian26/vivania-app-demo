import type { AssemblyStatus } from './assembly'

/** F3-08 (D-029): what happened on the day of the assembly. */
export const ASSEMBLY_EVENT_TYPES = [
  'REGISTRATION_OPENED',
  'STARTED',
  'SUSPENDED',
  'RESUMED',
  'FINISHED',
  'ITEM_STARTED',
  'ITEM_FINISHED',
  'VOTING_OPENED',
  'VOTING_CLOSED',
  // F5-03 (D-044): proposals raised during the session.
  'PROPOSAL_ADDED',
  'PROPOSAL_WITHDRAWN',
] as const
export type AssemblyEventType = (typeof ASSEMBLY_EVENT_TYPES)[number]

/**
 * Entry of the log of an assembly: a status change or an agenda item
 * started or finished, with who did it. Evidence for the minutes (Phase 4).
 */
export interface AssemblyEvent {
  id: string
  assemblyId: string
  type: AssemblyEventType
  itemId: string | null
  itemTitle: string | null
  userId: string
  userName: string
  at: Date
}

/** Event that records a status change, or null if it records none. */
export function transitionEvent(
  from: AssemblyStatus,
  to: AssemblyStatus,
): AssemblyEventType | null {
  if (to === 'REGISTRATION') return 'REGISTRATION_OPENED'
  if (to === 'IN_PROGRESS') {
    return from === 'SUSPENDED' ? 'RESUMED' : 'STARTED'
  }
  if (to === 'SUSPENDED') return 'SUSPENDED'
  if (to === 'FINISHED') return 'FINISHED'
  return null
}
