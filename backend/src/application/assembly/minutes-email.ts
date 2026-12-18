import { escapeHtml } from '@/base/util/helper'
import type { Assembly } from '@/domain/assembly/assembly'
import { formatDate, TYPE_NAMES } from './convocation-email'

/**
 * F4-03 (D-041): the approved minutes are published to the owners of the
 * roll. The PDF stays behind the session, in "Mis asambleas".
 */
export function minutesPublishedEmail(
  condominiumName: string,
  assembly: Assembly,
  ownerName: string,
  url: string,
) {
  const kind = TYPE_NAMES[assembly.type]
  const name = escapeHtml(condominiumName)
  return {
    subject: `Acta de la asamblea ${kind} de ${condominiumName}`,
    html:
      `<p>Hola ${escapeHtml(ownerName)}:</p>` +
      `<p>Ya está aprobada el acta de la asamblea ${kind} de ` +
      `<b>${name}</b> del ${formatDate(assembly.scheduledAt)}.</p>` +
      '<p>Puedes descargarla en Vivania, en «Mis asambleas»:</p>' +
      `<p><a href="${escapeHtml(url)}">Ver el acta</a></p>`,
  }
}

/** F4-02: each signer with an account is asked to review the minutes. */
export function minutesReviewEmail(
  condominiumName: string,
  assembly: Assembly,
  signerName: string,
  role: string,
  url: string,
) {
  const kind = TYPE_NAMES[assembly.type]
  return {
    subject: `Revisa el acta de la asamblea de ${condominiumName}`,
    html:
      `<p>Hola ${escapeHtml(signerName)}:</p>` +
      `<p>Como ${escapeHtml(role.toLowerCase())}, te pedimos revisar y ` +
      `aprobar el acta de la asamblea ${kind} de ` +
      `<b>${escapeHtml(condominiumName)}</b> del ` +
      `${formatDate(assembly.scheduledAt)}.</p>` +
      `<p><a href="${escapeHtml(url)}">Revisar el acta</a></p>`,
  }
}
