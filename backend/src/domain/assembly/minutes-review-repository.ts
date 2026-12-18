import type { MinutesReview } from './minutes-review'

/**
 * F4-02/F4-03 (D-041). Callers load the assembly with its condominiumId
 * first (tenant isolation).
 */
export abstract class MinutesReviewRepository {
  abstract find(assemblyId: string): Promise<MinutesReview | null>
  /** Saves the draft or review with its signers (replaced). */
  abstract save(review: MinutesReview): Promise<void>
  /** Marks one signer's online approval; false if already approved. */
  abstract approveSigner(
    assemblyId: string,
    attendeeId: string,
    at: Date,
  ): Promise<boolean>
  /**
   * Freezes the approved minutes, only from IN_REVIEW. False when someone
   * else approved it first.
   */
  abstract markApproved(review: MinutesReview): Promise<boolean>
}
