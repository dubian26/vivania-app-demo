import { escapeHtml } from '@/base/util/helper'
import type { AgendaItem } from '@/domain/assembly/agenda-item'
import type { Assembly } from '@/domain/assembly/assembly'

export const TYPE_NAMES = {
  ORDINARY: 'ordinaria',
  EXTRAORDINARY: 'extraordinaria',
} as const

const COLOMBIA = 'America/Bogota'

export const formatDate = (instant: Date) =>
  new Intl.DateTimeFormat('es-CO', {
    timeZone: COLOMBIA,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(instant)

export const formatTime = (instant: Date) =>
  new Intl.DateTimeFormat('es-CO', {
    timeZone: COLOMBIA,
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant)

/** F2-07: titles of the documents, read in Vivania. */
const documentsHtml = (documents: string[]) => {
  if (documents.length === 0) return ''
  const items = documents.map((title) => `<li>${escapeHtml(title)}</li>`)
  return (
    '<p><b>Documentos de la asamblea</b> (consúltalos en Vivania)</p>' +
    `<ul>${items.join('')}</ul>`
  )
}

export interface ConvocationEmail {
  subject: string
  html: string
}

/** F2-06: notice of the assembly with its date, place and agenda. */
export function convocationEmail(
  condominiumName: string,
  assembly: Assembly,
  agenda: AgendaItem[],
  ownerName: string,
  documents: string[] = [],
  /** F4-05: date of the meeting without quorum (second call). */
  firstCallAt: Date | null = null,
): ConvocationEmail {
  const kind = TYPE_NAMES[assembly.type]
  const name = escapeHtml(condominiumName)
  const items = agenda
    .map((item) => {
      const vote = item.vote ? ' <i>(se vota)</i>' : ''
      return `<li>${escapeHtml(item.title)}${vote}</li>`
    })
    .join('')
  const agendaHtml = items
    ? `<p><b>Orden del día</b></p><ol>${items}</ol>`
    : ''

  const intro = firstCallAt
    ? `<p>La asamblea general ${kind} de <b>${name}</b> del ` +
      `${formatDate(firstCallAt)} no tuvo quórum. Por eso queda ` +
      'convocada la reunión de segunda convocatoria (Ley 675, art. 41), ' +
      'que decide con cualquier número plural de propietarios.</p>'
    : `<p>La administración de <b>${name}</b> convoca a la asamblea ` +
      `general ${kind} de copropietarios (presencial).</p>`
  const html =
    `<p>Hola, ${escapeHtml(ownerName)}:</p>` +
    intro +
    '<ul>' +
    `<li><b>Fecha:</b> ${formatDate(assembly.scheduledAt)}</li>` +
    `<li><b>Hora:</b> ${formatTime(assembly.scheduledAt)} ` +
    '(hora de Colombia)</li>' +
    `<li><b>Lugar:</b> ${escapeHtml(assembly.location)}</li>` +
    '</ul>' +
    agendaHtml +
    documentsHtml(documents) +
    '<p>Si no puedes asistir, puedes otorgar un poder a otra persona.</p>' +
    '<p>Este correo es la constancia de la convocatoria (Ley 675 de ' +
    `2001, art. ${firstCallAt ? 41 : 39}).</p>`

  const label = firstCallAt ? 'Segunda convocatoria' : 'Convocatoria'
  const subject = `${label}: asamblea ${kind} de ${condominiumName}`
  return { subject, html }
}
