import { escapeHtml } from '@/base/util/helper'
import type { Assembly } from '@/domain/assembly/assembly'
import {
  formatDate,
  formatTime,
  TYPE_NAMES,
} from './convocation-email'

/**
 * F2-10 (D-027): the holder of an approved proxy gets the link to their
 * personal QR, so a holder without a Vivania account can also enter.
 */
export function proxyApprovedEmail(
  condominiumName: string,
  assembly: Assembly,
  holderName: string,
  grantorName: string,
  qrUrl: string,
) {
  const kind = TYPE_NAMES[assembly.type]
  const name = escapeHtml(condominiumName)
  return {
    subject: `Tu código para la asamblea ${kind} de ${condominiumName}`,
    html:
      `<p>Hola ${escapeHtml(holderName)}:</p>` +
      `<p>La administración de <b>${name}</b> aprobó el poder que te ` +
      `otorgó <b>${escapeHtml(grantorName)}</b> para la asamblea ${kind} ` +
      `del ${formatDate(assembly.scheduledAt)} a las ` +
      `${formatTime(assembly.scheduledAt)}, en ` +
      `${escapeHtml(assembly.location)}.</p>` +
      '<p>Presenta tu código QR personal en la mesa de registro:</p>' +
      `<p><a href="${escapeHtml(qrUrl)}">Ver mi código QR</a></p>` +
      '<p>El código es personal y solo sirve para esta asamblea; no lo ' +
      'compartas.</p>',
  }
}
