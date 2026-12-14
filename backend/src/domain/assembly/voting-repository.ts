import type { Ballot, Voting, VotingResult } from './voting'

/** Votings of one assembly; callers load the assembly first. */
export abstract class VotingRepository {
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<Voting[]>
  /** Throws VotingError.AlreadyHeld if the item already has one. */
  abstract insert(voting: Voting): Promise<void>
  /** Marks it closed; false if another request closed it first. */
  abstract close(id: string, at: Date, byName: string): Promise<boolean>
  abstract saveResult(id: string, result: VotingResult): Promise<void>
  abstract listBallots(votingId: string): Promise<Ballot[]>
  /** Throws VotingError.AlreadyVoted on a second ballot. */
  abstract insertBallot(ballot: Ballot): Promise<void>
  /** Ballots of every voting of the assembly. */
  abstract countBallots(assemblyId: string): Promise<number>
}
