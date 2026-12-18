import type { Proposal } from './proposal'

/** Proposals of one assembly; callers load the assembly first. */
export abstract class ProposalRepository {
  /** By number. */
  abstract listByAssembly(assemblyId: string): Promise<Proposal[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<Proposal | null>
  /** Gives it the next number; callers wrap it in TxManager.run. */
  abstract insert(proposal: Omit<Proposal, 'number'>): Promise<Proposal>
  abstract withdraw(id: string, at: Date): Promise<void>
}
