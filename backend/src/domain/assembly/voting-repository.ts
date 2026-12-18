import type {
  Ballot,
  SecretVote,
  Voting,
  VotingResult,
} from './voting'

/** Votings of one assembly; callers load the assembly first. */
export abstract class VotingRepository {
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<Voting[]>
  abstract insert(voting: Voting): Promise<void>
  /** Marks it closed; false if another request closed it first. */
  abstract close(id: string, at: Date, byName: string): Promise<boolean>
  abstract saveResult(id: string, result: VotingResult): Promise<void>
  abstract listBallots(votingId: string): Promise<Ballot[]>
  /**
   * Throws VotingError.AlreadyVoted on a second ballot. A secret vote
   * (F5-02) is stored apart, in the same transaction as its ballot.
   */
  abstract insertBallot(ballot: Ballot, secret?: SecretVote): Promise<void>
  /** F5-02: answers of a secret voting, in no particular order. */
  abstract listSecretVotes(votingId: string): Promise<SecretVote[]>
  /** Ballots of every voting of the assembly. */
  abstract countBallots(assemblyId: string): Promise<number>
}
