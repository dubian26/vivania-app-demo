import {
  ReportRenderer,
} from '@/application/assembly/assembly-report'
import {
  attendeeCoefficient,
  quorumAtStart,
  votingOutcome,
  type MinutesData,
  type MinutesVoting,
} from '@/application/assembly/minutes'
import { Injectable } from '@/base/util/injectable'
import { SIGNER_ROLE_LABELS } from '@/domain/assembly/minutes-review'
import ExcelJS from 'exceljs'

/**
 * F4-06 (D-042): the assembly as an .xlsx with one sheet per section.
 * Mirrored in frontend/mock-server/report.ts: keep both in sync.
 */

/** Colombia has no daylight saving time: always UTC-5. */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000
const DATE_TIME = 'dd/mm/yyyy h:mm AM/PM'
const COEFFICIENT = '0.0000'
const HEAD_FILL = 'FFEEEEEE'
/** Printed landscape, every column on one page wide. */
const PRINT: Partial<ExcelJS.PageSetup> = {
  orientation: 'landscape',
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
}

const TYPE_LABELS = {
  ORDINARY: 'Ordinaria',
  EXTRAORDINARY: 'Extraordinaria',
} as const

const ITEM_STATUS = {
  PENDING: 'No se trató',
  IN_PROGRESS: 'En curso',
  FINISHED: 'Terminado',
} as const

/**
 * Excel dates have no time zone: the cell shows the wall clock of
 * Bogotá, so the value is shifted before writing it.
 */
const local = (at: Date | null) =>
  at ? new Date(at.getTime() - BOGOTA_OFFSET_MS) : null

const yesNo = (value: boolean) => (value ? 'Sí' : 'No')

interface Column {
  header: string
  width: number
  format?: string
}

function sheet(book: ExcelJS.Workbook, name: string, columns: Column[]) {
  const ws = book.addWorksheet(name, {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: PRINT,
  })
  ws.columns = columns.map((column) => ({
    header: column.header,
    width: column.width,
    style: column.format ? { numFmt: column.format } : {},
  }))
  const head = ws.getRow(1)
  head.font = { bold: true }
  head.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: HEAD_FILL },
  }
  head.alignment = { vertical: 'middle', wrapText: true }
  return ws
}

function writeSummary(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = book.addWorksheet('Resumen', { pageSetup: PRINT })
  ws.columns = [{ width: 30 }, { width: 60 }]
  const start = quorumAtStart(data)
  const rows: [string, string | number | Date | null, string?][] = [
    ['Copropiedad', data.condominium.name],
    ['NIT', data.condominium.taxId],
    ['Asamblea', TYPE_LABELS[data.assembly.type]],
    ['Convocatoria', callLabel(data)],
    ['Fecha y hora anunciada', local(data.assembly.scheduledAt), DATE_TIME],
    ['Lugar', data.assembly.location],
    ['Convocada', local(data.assembly.convenedAt), DATE_TIME],
    ['Inicio', local(data.assembly.startedAt), DATE_TIME],
    ['Cierre', local(data.assembly.finishedAt), DATE_TIME],
    ['Unidades del padrón', data.roll.units],
    ['Propietarios del padrón', data.roll.owners],
    ['Coeficiente del padrón (%)', data.roll.coefficient, COEFFICIENT],
    ['Asistentes registrados', data.attendees.length],
    [
      'Quórum de constitución (%)',
      start ? start.percent : null,
      COEFFICIENT,
    ],
    ['Propietarios al iniciar', start ? start.owners : null],
    ['Hubo quórum al iniciar', start ? yesNo(start.reached) : null],
    data.assembly.firstCallAt
      ? ['Quórum exigido', 'Número plural de propietarios (art. 41)']
      : ['Quórum exigido (más de, %)', data.rules.quorumPercent],
    ['Votación por', basisLabel(data.rules.votingBasis)],
  ]
  if (data.assembly.secondCallAt) {
    rows.push([
      'Segunda convocatoria',
      local(data.assembly.secondCallAt),
      DATE_TIME,
    ])
  }
  for (const signer of data.signers) {
    rows.push([SIGNER_ROLE_LABELS[signer.role], signer.fullName])
  }
  rows.push(['Acta', minutesState(data)])
  rows.push(['Registros de auditoría', data.seal.entries])
  rows.push(['Sello de auditoría', data.seal.lastHash])
  rows.push(['Generado', local(data.generatedAt), DATE_TIME])
  for (const [label, value, format] of rows) {
    const row = ws.addRow([label, value ?? '—'])
    row.getCell(1).font = { bold: true }
    if (format && value !== null) row.getCell(2).numFmt = format
    row.getCell(2).alignment = { horizontal: 'left' }
  }
}

/** F4-05: first call, or the second one of the meeting without quorum. */
function callLabel(data: MinutesData) {
  const first = data.assembly.firstCallAt
  if (!first) return 'Primera'
  const day = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  }).format(first)
  return `Segunda (art. 41), de la reunión del ${day}`
}

const basisLabel = (basis: MinutesData['rules']['votingBasis']) =>
  basis === 'COEFFICIENT' ? 'Coeficiente' : 'Unidad'

function minutesState(data: MinutesData) {
  if (!data.approval) return 'Borrador'
  return data.approval.via === 'SIGNED'
    ? 'Aprobada con el acta firmada'
    : 'Aprobada en línea'
}

function writeAttendance(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Asistencia', [
    { header: 'N.°', width: 6 },
    { header: 'Asistente', width: 28 },
    { header: 'Documento', width: 14 },
    { header: 'Unidad', width: 16 },
    { header: 'Coeficiente (%)', width: 14, format: COEFFICIENT },
    { header: 'Poder de', width: 26 },
    { header: 'Registro', width: 20, format: DATE_TIME },
    { header: 'Método', width: 10 },
  ])
  data.attendees.forEach((attendee, index) => {
    for (const unit of attendee.units) {
      ws.addRow([
        index + 1,
        attendee.fullName,
        attendee.document ?? '',
        unit.label,
        unit.coefficient,
        unit.grantorName ?? '',
        local(attendee.registeredAt),
        attendee.method === 'QR' ? 'QR' : 'Manual',
      ])
    }
  })
  const total = data.attendees.reduce(
    (sum, attendee) => sum + attendeeCoefficient(attendee),
    0,
  )
  const rounded = Math.round(total * 1e4) / 1e4
  const row = ws.addRow(['', 'Total registrado', '', '', rounded])
  row.font = { bold: true }
}

function writeMoves(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Entradas y salidas', [
    { header: 'Asistente', width: 28 },
    { header: 'Movimiento', width: 12 },
    { header: 'Hora', width: 20, format: DATE_TIME },
    { header: 'Desde', width: 14 },
  ])
  for (const move of data.moves) {
    ws.addRow([
      move.attendeeName,
      move.kind === 'LEFT' ? 'Salió' : 'Regresó',
      local(move.at),
      move.selfService ? 'Su celular' : 'Mesa',
    ])
  }
}

function writeVerifications(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Verificaciones', [
    { header: 'N.°', width: 6 },
    { header: 'Abierta', width: 20, format: DATE_TIME },
    { header: 'Cerrada', width: 20, format: DATE_TIME },
    { header: 'Confirmaron', width: 12 },
    { header: 'Ausentes', width: 10 },
    { header: 'Presente (%)', width: 13, format: COEFFICIENT },
    { header: 'Quórum', width: 9 },
  ])
  for (const v of data.verifications) {
    ws.addRow([
      v.number,
      local(v.openedAt),
      local(v.closedAt),
      v.confirmed,
      v.absent,
      v.presentPercent,
      yesNo(v.reached),
    ])
  }
}

function writeAgenda(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Orden del día', [
    { header: 'N.°', width: 6 },
    { header: 'Punto', width: 40 },
    { header: 'Estado', width: 12 },
    { header: 'Inicio', width: 20, format: DATE_TIME },
    { header: 'Fin', width: 20, format: DATE_TIME },
    { header: 'Resumen', width: 60 },
  ])
  for (const item of data.agenda) {
    const row = ws.addRow([
      item.position,
      item.title,
      ITEM_STATUS[item.status],
      local(item.startedAt),
      local(item.finishedAt),
      item.summary ?? '',
    ])
    row.alignment = { vertical: 'top', wrapText: true }
  }
}

/** Every answer with its weight: Sí/No/Abstención or the options. */
function answers(voting: MinutesVoting) {
  if (voting.options.length === 0) {
    return [voting.yes, voting.no, voting.abstain, '']
  }
  const options = voting.options
    .map((option, index) => `${option}: ${voting.optionWeights[index] ?? 0}`)
    .join(' · ')
  return ['', '', voting.abstain, options]
}

/** Sí, No, Abstención, Base and Necesario in the voting sheet. */
const WEIGHT_COLUMNS = [9, 10, 11, 13, 14]

function writeVotings(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Votaciones', [
    { header: 'Punto', width: 30 },
    { header: 'Pregunta', width: 40 },
    { header: 'Mayoría', width: 11 },
    { header: 'Voto', width: 10 },
    { header: 'Por', width: 12 },
    { header: 'Abierta', width: 20, format: DATE_TIME },
    { header: 'Cerrada', width: 20, format: DATE_TIME },
    { header: 'Votantes', width: 9 },
    { header: 'Sí', width: 10 },
    { header: 'No', width: 10 },
    { header: 'Abstención', width: 11 },
    { header: 'Opciones', width: 36 },
    { header: 'Base', width: 10 },
    { header: 'Necesario', width: 10 },
    { header: 'Resultado', width: 22 },
  ])
  for (const item of data.agenda) {
    for (const voting of item.votings) {
      const row = ws.addRow([
        `${item.position}. ${item.title}`,
        voting.proposalNumber
          ? `(Proposición ${voting.proposalNumber}) ${voting.question}`
          : voting.question,
        voting.majority === 'QUALIFIED' ? 'Calificada' : 'Simple',
        // F5-02 (D-044): never who voted what, secret or not.
        voting.secret ? 'Secreto' : 'Nominal',
        basisLabel(voting.basis),
        local(voting.openedAt),
        local(voting.closedAt),
        voting.voters,
        ...answers(voting),
        voting.base,
        voting.required,
        votingOutcome(voting),
      ])
      row.alignment = { vertical: 'top', wrapText: true }
      // Weights are coefficients (%) or a number of units.
      const format = voting.basis === 'COEFFICIENT' ? COEFFICIENT : '0'
      for (const column of WEIGHT_COLUMNS) {
        row.getCell(column).numFmt = format
      }
    }
  }
}

/** F5-03 (D-044): proposals raised during the session. */
function writeProposals(book: ExcelJS.Workbook, data: MinutesData) {
  const ws = sheet(book, 'Proposiciones', [
    { header: 'N.°', width: 6 },
    { header: 'Punto', width: 30 },
    { header: 'Proposición', width: 40 },
    { header: 'Detalle', width: 40 },
    { header: 'Propuesta por', width: 26 },
    { header: 'Estado', width: 12 },
  ])
  for (const item of data.agenda) {
    for (const proposal of item.proposals) {
      const row = ws.addRow([
        proposal.number,
        `${item.position}. ${item.title}`,
        proposal.title,
        proposal.description ?? '',
        proposal.proposerName,
        proposal.withdrawn ? 'Retirada' : 'Registrada',
      ])
      row.alignment = { vertical: 'top', wrapText: true }
    }
  }
}

export async function renderAssemblyWorkbook(
  data: MinutesData,
): Promise<Buffer> {
  const book = new ExcelJS.Workbook()
  book.creator = 'Vivania'
  book.created = data.generatedAt
  writeSummary(book, data)
  writeAttendance(book, data)
  writeMoves(book, data)
  writeVerifications(book, data)
  writeAgenda(book, data)
  writeVotings(book, data)
  writeProposals(book, data)
  const buffer = await book.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

@Injectable()
export class ExcelReportRenderer extends ReportRenderer {
  render(data: MinutesData): Promise<Buffer> {
    return renderAssemblyWorkbook(data)
  }
}
