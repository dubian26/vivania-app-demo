/** F5-03 (D-044): a proposal is kept, or withdrawn by who raised it. */
export const PROPOSAL_STATUSES = ['RECORDED', 'WITHDRAWN'] as const
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number]

/**
 * F5-03 (D-044): a proposal (proposiciones y varios) raised in the room
 * during the session. The moderator records it in the item being
 * treated and may put it to a vote with a question of their own; it is
 * never deleted, only withdrawn while it has not been voted.
 */
export interface Proposal {
  id: string
  assemblyId: string
  itemId: string
  /** 1, 2, 3... within the assembly. */
  number: number
  title: string
  description: string | null
  /** Who raised it (free text: owner, proxy holder or guest). */
  proposerName: string
  status: ProposalStatus
  createdByName: string
  createdAt: Date
  withdrawnAt: Date | null
}
