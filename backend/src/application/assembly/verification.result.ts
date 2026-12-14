import type {
  Verification,
  VerificationResult,
} from '@/domain/assembly/verification'

/** What screens see of a verification: never its secret. */
export interface VerificationView {
  id: string
  number: number
  openedByName: string
  openedAt: Date
  closesAt: Date
  closedAt: Date | null
  /** Confirmations so far (open) or at the close. */
  confirmed: number
  result: VerificationResult | null
}

export const verificationView = (
  verification: Verification,
  confirmed: number,
): VerificationView => ({
  id: verification.id,
  number: verification.number,
  openedByName: verification.openedByName,
  openedAt: verification.openedAt,
  closesAt: verification.closesAt,
  closedAt: verification.closedAt,
  confirmed: verification.result?.confirmed ?? confirmed,
  result: verification.result,
})
