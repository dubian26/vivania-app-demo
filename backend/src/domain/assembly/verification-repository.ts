import type { Verification, VerificationResult } from './verification'

/** Verifications of one assembly; callers load the assembly first. */
export abstract class VerificationRepository {
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<Verification[]>
  abstract insert(verification: Verification): Promise<void>
  /** Marks it closed; false if another request closed it first. */
  abstract close(id: string, closedAt: Date): Promise<boolean>
  abstract saveResult(id: string, result: VerificationResult): Promise<void>
  /** Ids of the attendees who confirmed. */
  abstract confirmedIds(verificationId: string): Promise<Set<string>>
  /** Throws VerificationError.AlreadyConfirmed on a second one. */
  abstract confirm(
    verificationId: string,
    attendeeId: string,
    at: Date,
  ): Promise<void>
  /** Confirmations of every verification of the assembly. */
  abstract countConfirmations(assemblyId: string): Promise<number>
}
