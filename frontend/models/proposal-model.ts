// F5-03 (D-044): proposals (proposiciones y varios) of the session.
export type ProposalStatus = "RECORDED" | "WITHDRAWN"

export interface ProposalModel {
  id: string
  number: number
  itemId: string
  itemPosition: number
  itemTitle: string
  title: string
  description: string | null
  proposerName: string
  status: ProposalStatus
  createdByName: string
  createdAt: string
  withdrawnAt: string | null
  // Votings that decided it, oldest first.
  votingIds: string[]
}

export interface ProposalSaveModel {
  title: string
  description: string | null
  proposerName: string
}
