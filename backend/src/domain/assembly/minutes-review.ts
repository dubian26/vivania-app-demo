/**
 * F4-02/F4-03 (D-041): the minutes after the assembly. The
 * administration picks the president, the secretary and the verification
 * commission among the attendees and writes a short summary per item;
 * the signers approve it online (or it is approved with the scan signed
 * on paper) and then it is frozen and published to the owners.
 */
export const MINUTES_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED'] as const
export type MinutesStatus = (typeof MINUTES_STATUSES)[number]

export const MINUTES_APPROVALS = ['ONLINE', 'SIGNED'] as const
export type MinutesApproval = (typeof MINUTES_APPROVALS)[number]

export const SIGNER_ROLES = ['PRESIDENT', 'SECRETARY', 'COMMISSION'] as const
export type SignerRole = (typeof SIGNER_ROLES)[number]

export const SIGNER_ROLE_LABELS: Record<SignerRole, string> = {
  PRESIDENT: 'Presidente',
  SECRETARY: 'Secretario',
  COMMISSION: 'Comisión verificadora',
}

/** At most this many people in the verification commission. */
export const MAX_COMMISSION = 5
export const MAX_SUMMARY = 1000
export const MAX_OBSERVATIONS = 3000

export interface MinutesSigner {
  attendeeId: string
  role: SignerRole
  /** Order within the role (the commission). */
  position: number
  fullName: string
  /** Null for a holder without an account: signs on paper. */
  userId: string | null
  approvedAt: Date | null
}

export interface MinutesReview {
  assemblyId: string
  status: MinutesStatus
  /** Summary of each agenda item, by item id. */
  summaries: Record<string, string>
  observations: string | null
  signers: MinutesSigner[]
  updatedBy: string
  updatedAt: Date
  submittedAt: Date | null
  approvedAt: Date | null
  approvedVia: MinutesApproval | null
  pdfKey: string | null
  pdfHash: string | null
  signedKey: string | null
  signedFileName: string | null
  signedContentType: string | null
}

export const emptyReview = (
  assemblyId: string,
  userId: string,
  at: Date,
): MinutesReview => ({
  assemblyId,
  status: 'DRAFT',
  summaries: {},
  observations: null,
  signers: [],
  updatedBy: userId,
  updatedAt: at,
  submittedAt: null,
  approvedAt: null,
  approvedVia: null,
  pdfKey: null,
  pdfHash: null,
  signedKey: null,
  signedFileName: null,
  signedContentType: null,
})

const ROLE_ORDER: Record<SignerRole, number> = {
  PRESIDENT: 0,
  SECRETARY: 1,
  COMMISSION: 2,
}

/** President, secretary, then the commission in its order. */
export const sortSigners = (signers: MinutesSigner[]) =>
  [...signers].sort(
    (a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.position - b.position,
  )

export const signerOf = (review: MinutesReview, role: SignerRole) =>
  review.signers.find((signer) => signer.role === role) ?? null

/** Who still has to approve online. */
export const pendingSigners = (review: MinutesReview) =>
  review.signers.filter((signer) => signer.approvedAt === null)

/** Online approval needs an account for every signer. */
export const canApproveOnline = (review: MinutesReview) =>
  review.signers.every((signer) => signer.userId !== null)

export const minutesPdfKey = (assemblyId: string) =>
  `minutes/${assemblyId}/acta.pdf`
