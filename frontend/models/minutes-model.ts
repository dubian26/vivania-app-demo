// F4-02/F4-03 (D-041): review, approval and publication of the minutes.

export const MINUTES_STATUSES = ["DRAFT", "IN_REVIEW", "APPROVED"] as const
export type MinutesStatus = (typeof MINUTES_STATUSES)[number]

export type MinutesApproval = "ONLINE" | "SIGNED"

export const SIGNER_ROLES = ["PRESIDENT", "SECRETARY", "COMMISSION"] as const
export type SignerRole = (typeof SIGNER_ROLES)[number]

export const SIGNER_ROLE_LABELS: Record<SignerRole, string> = {
  PRESIDENT: "Presidente",
  SECRETARY: "Secretario",
  COMMISSION: "Comisión verificadora",
}

export const MINUTES_STATUS_LABELS: Record<MinutesStatus, string> = {
  DRAFT: "Borrador",
  IN_REVIEW: "En revisión",
  APPROVED: "Aprobada",
}

export const MAX_COMMISSION = 5
export const MAX_SUMMARY = 1000
export const MAX_OBSERVATIONS = 3000

export interface MinutesSignerModel {
  attendeeId: string
  role: SignerRole
  fullName: string
  hasAccount: boolean
  approvedAt: string | null
}

export interface MinutesReviewModel {
  assemblyId: string
  status: MinutesStatus
  observations: string | null
  // Summary of each agenda item, by item id.
  summaries: Record<string, string>
  signers: MinutesSignerModel[]
  attendees: { id: string; fullName: string; hasAccount: boolean }[]
  items: { id: string; position: number; title: string; treated: boolean }[]
  // All signers have an account: they can approve online.
  onlineApproval: boolean
  submittedAt: string | null
  approvedAt: string | null
  approvedVia: MinutesApproval | null
  pdfHash: string | null
  signedFileName: string | null
}

export interface MinutesReviewInput {
  presidentId: string | null
  secretaryId: string | null
  commissionIds: string[]
  summaries: Record<string, string>
  observations: string | null
}

// What "Mis asambleas" shows of the minutes.
export interface MyMinutesModel {
  published: boolean
  inReview: boolean
  role: SignerRole | null
  approvedAt: string | null
}
