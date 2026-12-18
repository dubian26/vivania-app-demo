import { COLOMBIA_TIME_ZONE } from "@/lib/assembly-schedule"
import {
  SIGNER_ROLE_LABELS,
  type MinutesReviewInput,
  type MinutesReviewModel,
  type MinutesSignerModel,
  type SignerRole,
} from "@/models/minutes-model"

// F4-02/F4-03 (D-041): how the screens read the review of the minutes.

// "14/12/2026, 10:00 a. m." in Colombia time.
export function formatMinutesTime(at: string) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(at))
}

// What the signers of the form are: one president, one secretary and the
// commission in its order.
export interface SignersForm {
  presidentId: string | null
  secretaryId: string | null
  commissionIds: string[]
}

export function signersForm(review: MinutesReviewModel): SignersForm {
  const of = (role: SignerRole) =>
    review.signers.filter((signer) => signer.role === role)
  return {
    presidentId: of("PRESIDENT")[0]?.attendeeId ?? null,
    secretaryId: of("SECRETARY")[0]?.attendeeId ?? null,
    commissionIds: of("COMMISSION").map((signer) => signer.attendeeId),
  }
}

// Attendees still free for a role: each person has one role only.
export function freeAttendees(
  review: MinutesReviewModel,
  form: SignersForm,
  keep: string | null = null
) {
  const taken = new Set(
    [form.presidentId, form.secretaryId, ...form.commissionIds].filter(
      (id): id is string => id !== null && id !== keep
    )
  )
  return review.attendees.filter((attendee) => !taken.has(attendee.id))
}

export function reviewInput(
  form: SignersForm,
  summaries: Record<string, string>,
  observations: string
): MinutesReviewInput {
  const texts = Object.entries(summaries)
    .map(([id, text]) => [id, text.trim()] as const)
    .filter(([, text]) => text.length > 0)
  return {
    ...form,
    summaries: Object.fromEntries(texts),
    observations: observations.trim() || null,
  }
}

// One line for a signer during the review.
export function signerState(signer: MinutesSignerModel) {
  if (signer.approvedAt) {
    return `Aprobó el ${formatMinutesTime(signer.approvedAt)}`
  }
  return signer.hasAccount ? "Pendiente" : "Sin cuenta: firma en papel"
}

export const signerRoleLabel = (role: SignerRole) => SIGNER_ROLE_LABELS[role]

// The short message at the top of the screen.
export function reviewStatusText(review: MinutesReviewModel) {
  if (review.status === "APPROVED") {
    const how =
      review.approvedVia === "SIGNED" ? "con el acta firmada" : "en línea"
    const at = review.approvedAt ? formatMinutesTime(review.approvedAt) : ""
    return `Aprobada ${how} el ${at} y publicada a los propietarios.`
  }
  if (review.status === "IN_REVIEW") {
    return review.onlineApproval
      ? "Los firmantes la aprueban desde «Mis asambleas»."
      : "Algún firmante no tiene cuenta: sube el acta firmada."
  }
  return "Elige los firmantes, escribe los resúmenes y envíala a revisión."
}

// "Acta 2027-03-20.pdf": the day of the assembly in Colombia.
const fileDay = (scheduledAt: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(scheduledAt))

export function minutesFileName(scheduledAt: string) {
  return `Acta ${fileDay(scheduledAt)}.pdf`
}

// F4-06 (D-042): attendance and results as a workbook.
export function reportFileName(scheduledAt: string) {
  return `Asamblea ${fileDay(scheduledAt)}.xlsx`
}
