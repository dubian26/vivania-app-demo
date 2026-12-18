import PDFDocument from "pdfkit"
import type { AssemblyType } from "@/models/assembly-model"
import type { MajorityType } from "@/models/agenda-model"
import type { CheckInMethod } from "@/models/desk-model"
import type { VotingBasis } from "@/models/condominium-model"
import { SECOND_CALL_MIN_OWNERS } from "@/lib/business-days"
import {
  SIGNER_ROLE_LABELS,
  type MinutesApproval,
  type SignerRole,
} from "@/models/minutes-model"

/**
 * F4-01/F4-07 (D-040): everything the minutes (acta) say, read once from
 * the assembly. Mirrors backend application/assembly/minutes.ts and
 * infrastructure/pdf/minutes-pdf.ts: keep the data, the helpers and the
 * layout in sync.
 */
export interface MinutesData {
  condominium: {
    name: string
    taxId: string
    address: string
    city: string
  }
  assembly: {
    type: AssemblyType
    location: string
    scheduledAt: Date
    convenedAt: Date | null
    startedAt: Date | null
    finishedAt: Date | null
    /** F4-05: this is a second call of the meeting on that date. */
    firstCallAt: Date | null
    /** F4-05: the second call convened after this meeting. */
    secondCallAt: Date | null
  }
  rules: {
    quorumPercent: number
    qualifiedMajorityPercent: number
    votingBasis: VotingBasis
  }
  roll: { units: number; coefficient: number; owners: number }
  notices: { sent: number; failed: number }
  attendees: MinutesAttendee[]
  moves: MinutesMove[]
  agenda: MinutesItem[]
  verifications: MinutesVerification[]
  /** Suspensions and resumptions, oldest first. */
  pauses: { kind: "SUSPENDED" | "RESUMED"; at: Date; byName: string }[]
  /** F4-02: president, secretary and commission (D-041). */
  signers: { role: SignerRole; fullName: string; approvedAt: Date | null }[]
  /** F4-02: general observations of the secretary. */
  observations: string | null
  /** Set once approved: no longer a draft. */
  approval: { at: Date; via: MinutesApproval } | null
  /** F4-04: the audit trail seals the minutes. */
  seal: { entries: number; lastHash: string | null; intact: boolean }
  generatedAt: Date
}

export interface MinutesAttendee {
  id: string
  fullName: string
  document: string | null
  method: CheckInMethod
  registeredAt: Date
  /** Owners present in person or through a proxy (art. 41). */
  owners: number
  units: { label: string; coefficient: number; grantorName: string | null }[]
}

export interface MinutesMove {
  attendeeId: string
  attendeeName: string
  kind: "LEFT" | "RETURNED"
  at: Date
  selfService: boolean
}

export interface MinutesVoting {
  question: string
  majority: MajorityType
  options: string[]
  basis: VotingBasis
  planned: boolean
  /** F5-02 (D-044): only totals exist; nobody knows who voted what. */
  secret: boolean
  /** F5-03 (D-044): number of the proposal it decided. */
  proposalNumber: number | null
  openedAt: Date
  closedAt: Date | null
  voters: number
  yes: number
  no: number
  abstain: number
  optionWeights: number[]
  winner: number | null
  base: number
  required: number
  requiredPercent: number
  approved: boolean
  noQuorum: boolean
}

export interface MinutesItem {
  position: number
  title: string
  description: string | null
  /** F4-02: what the secretary wrote about the item. */
  summary: string | null
  status: "PENDING" | "IN_PROGRESS" | "FINISHED"
  startedAt: Date | null
  finishedAt: Date | null
  votings: MinutesVoting[]
  /** F5-03 (D-044): proposals raised while it was treated. */
  proposals: MinutesProposal[]
}

export interface MinutesProposal {
  number: number
  title: string
  description: string | null
  proposerName: string
  withdrawn: boolean
}

export interface MinutesVerification {
  number: number
  openedAt: Date
  closedAt: Date | null
  confirmed: number
  absent: number
  presentPercent: number
  reached: boolean
}

const round4 = (value: number) => Math.round(value * 1e4) / 1e4

export const attendeeCoefficient = (attendee: MinutesAttendee) =>
  attendee.units.reduce((total, unit) => total + unit.coefficient, 0)

/**
 * Who was in the room when the assembly started: registered before it
 * and not out by then (F3-05). Absences only begin at a later presence
 * check, so they do not count here.
 */
export function quorumAtStart(data: MinutesData) {
  const startedAt = data.assembly.startedAt
  if (!startedAt) return null
  const present = data.attendees.filter((attendee) => {
    if (attendee.registeredAt > startedAt) return false
    const before = data.moves.filter(
      (move) => move.attendeeId === attendee.id && move.at <= startedAt
    )
    const last = before.at(-1)
    return !last || last.kind === "RETURNED"
  })
  const coefficient = present.reduce(
    (total, attendee) => total + attendeeCoefficient(attendee),
    0
  )
  const total = data.roll.coefficient || 100
  const percent = round4((coefficient / total) * 100)
  const owners = present.reduce((sum, attendee) => sum + attendee.owners, 0)
  // F4-05 (D-043): a second call decides with a plural number of owners.
  const reached = data.assembly.firstCallAt
    ? owners >= SECOND_CALL_MIN_OWNERS
    : percent > data.rules.quorumPercent
  return {
    attendees: present.length,
    owners,
    coefficient: round4(coefficient),
    percent,
    reached,
  }
}

/** F4-07 (art. 42): whether the quorum held through the session. */
export function quorumContinuity(data: MinutesData): string {
  const closed = data.verifications.filter((v) => v.closedAt !== null)
  if (closed.length === 0) {
    return (
      "No se hicieron verificaciones de presencia después del inicio; " +
      "el quórum de constitución es el registrado en la mesa."
    )
  }
  const lost = closed.find((v) => !v.reached)
  if (!lost) {
    const count =
      closed.length === 1
        ? "la verificación"
        : `las ${closed.length} verificaciones`
    return `El quórum se mantuvo en ${count} de presencia de la sesión.`
  }
  return (
    `El quórum no se alcanzó en la verificación ${lost.number}; las ` +
    "votaciones cerradas sin quórum quedaron sin efecto."
  )
}

/** What a closed voting decided, in a few words. */
export function votingOutcome(voting: MinutesVoting): string {
  if (!voting.closedAt) return "Sin cerrar"
  if (voting.noQuorum) return "Sin quórum: sin efecto"
  if (voting.options.length > 0) {
    if (voting.winner === null) return "Sin decisión"
    return `Gana «${voting.options[voting.winner]}»`
  }
  return voting.approved ? "Aprobada" : "No aprobada"
}

type Doc = PDFKit.PDFDocument

const ZONE = "America/Bogota"
const MARGIN = 54
/** Space and lines of one row of signatures. */
const SIGNATURE_ROW = 75
const GRAY = "#555555"
const LINE = "#bbbbbb"
const HEAD_FILL = "#eeeeee"

const TYPE_TITLES = {
  ORDINARY: "ORDINARIA",
  EXTRAORDINARY: "EXTRAORDINARIA",
} as const

const dateText = (at: Date) =>
  new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: ZONE,
  }).format(at)

const shortDate = (at: Date) =>
  new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: ZONE,
  }).format(at)

const timeText = (at: Date | null) =>
  at
    ? new Intl.DateTimeFormat("es-CO", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: ZONE,
      }).format(at)
    : "—"

/** Ends a sentence; the times already end with a period («p. m.»). */
const sentence = (text: string) => (text.endsWith(".") ? text : `${text}.`)

const number = (value: number, digits = 4) =>
  value.toLocaleString("es-CO", { maximumFractionDigits: digits })

const percent = (value: number) => `${number(value)} %`

/** A weight in the basis of the voting: coefficient % or units. */
const weight = (voting: MinutesVoting, value: number) =>
  voting.basis === "COEFFICIENT"
    ? percent(value)
    : `${number(value, 0)} ${value === 1 ? "unidad" : "unidades"}`

interface Column {
  title: string
  width: number
  align?: "left" | "right" | "center"
}

class MinutesWriter {
  constructor(private readonly doc: Doc) {}

  private get width() {
    return this.doc.page.width - MARGIN * 2
  }

  private get bottom() {
    return this.doc.page.height - MARGIN - 18
  }

  private ensure(height: number) {
    if (this.doc.y + height > this.bottom) this.doc.addPage()
  }

  private section = 0

  /** Numbered section title. */
  heading(text: string) {
    this.ensure(40)
    this.doc.moveDown(0.8)
    this.doc.font("Helvetica-Bold").fontSize(11).fillColor("black")
    this.section += 1
    const title = `${this.section}. ${text}`.toUpperCase()
    this.doc.text(title, MARGIN, this.doc.y, {
      width: this.width,
    })
    const y = this.doc.y + 2
    this.doc
      .moveTo(MARGIN, y)
      .lineTo(MARGIN + this.width, y)
      .lineWidth(0.6)
      .strokeColor(LINE)
      .stroke()
    this.doc.moveDown(0.5)
  }

  /** `keep` reserves room below, so a title never ends a page alone. */
  paragraph(
    text: string,
    options: { bold?: boolean; gray?: boolean; keep?: number } = {}
  ) {
    const font = options.bold ? "Helvetica-Bold" : "Helvetica"
    this.doc.font(font).fontSize(10)
    this.doc.fillColor(options.gray ? GRAY : "black")
    const height = this.doc.heightOfString(text, { width: this.width })
    this.ensure(height + (options.keep ?? 0))
    this.doc.text(text, MARGIN, this.doc.y, { width: this.width })
    this.doc.moveDown(0.3)
  }

  space() {
    this.doc.moveDown(0.4)
  }

  field(label: string, value: string) {
    const labelWidth = 130
    this.doc.fontSize(10)
    const valueWidth = this.width - labelWidth
    const height = this.doc.heightOfString(value, { width: valueWidth })
    this.ensure(height)
    const y = this.doc.y
    this.doc.font("Helvetica-Bold").fillColor("black")
    this.doc.text(label, MARGIN, y, { width: labelWidth })
    this.doc.font("Helvetica")
    this.doc.text(value, MARGIN + labelWidth, y, { width: valueWidth })
    this.doc.y = y + Math.max(height, 12) + 3
  }

  table(columns: Column[], rows: string[][]) {
    const total = columns.reduce((sum, column) => sum + column.width, 0)
    const scale = this.width / total
    const widths = columns.map((column) => column.width * scale)
    const drawRow = (cells: string[], header: boolean) => {
      this.doc.font(header ? "Helvetica-Bold" : "Helvetica").fontSize(9)
      const heights = cells.map((cell, index) =>
        this.doc.heightOfString(cell, { width: widths[index] - 8 })
      )
      const height = Math.max(...heights) + 8
      if (this.doc.y + height > this.bottom) {
        this.doc.addPage()
        if (!header)
          drawRow(
            columns.map((column) => column.title),
            true
          )
        this.doc.font(header ? "Helvetica-Bold" : "Helvetica").fontSize(9)
      }
      const y = this.doc.y
      if (header) {
        this.doc.rect(MARGIN, y, this.width, height).fill(HEAD_FILL)
      }
      this.doc.fillColor("black")
      let x = MARGIN
      for (const [index, cell] of cells.entries()) {
        this.doc.text(cell, x + 4, y + 4, {
          width: widths[index] - 8,
          align: columns[index].align ?? "left",
        })
        x += widths[index]
      }
      this.doc
        .moveTo(MARGIN, y + height)
        .lineTo(MARGIN + this.width, y + height)
        .lineWidth(0.4)
        .strokeColor(LINE)
        .stroke()
      this.doc.y = y + height
    }
    drawRow(
      columns.map((column) => column.title),
      true
    )
    for (const row of rows) drawRow(row, false)
    this.doc.x = MARGIN
    this.doc.moveDown(0.5)
  }

  /** Two signature blocks per row: line, name, role and approval. */
  signatures(signers: MinutesSigner[]) {
    const half = this.width / 2
    const lineWidth = half - 30
    this.doc.moveDown(1)
    // Keeps every signature on one page.
    this.ensure(Math.ceil(signers.length / 2) * SIGNATURE_ROW)
    for (let index = 0; index < signers.length; index += 2) {
      this.ensure(SIGNATURE_ROW)
      this.doc.moveDown(2.5)
      const y = this.doc.y
      let bottom = y
      for (const [column, signer] of signers
        .slice(index, index + 2)
        .entries()) {
        const x = MARGIN + column * half
        this.doc
          .moveTo(x, y)
          .lineTo(x + lineWidth, y)
          .lineWidth(0.6)
          .strokeColor("black")
          .stroke()
        this.doc.font("Helvetica-Bold").fontSize(9).fillColor("black")
        this.doc.text(signer.fullName || " ", x, y + 4, { width: lineWidth })
        this.doc.font("Helvetica").fillColor("black")
        this.doc.text(signer.label, x, this.doc.y, { width: lineWidth })
        if (signer.note) {
          this.doc.fillColor(GRAY).text(signer.note, x, this.doc.y, {
            width: lineWidth,
          })
        }
        bottom = Math.max(bottom, this.doc.y)
      }
      this.doc.y = bottom
    }
    this.doc.x = MARGIN
  }
}

interface MinutesSigner {
  fullName: string
  label: string
  note: string | null
}

function writeHeader(doc: Doc, data: MinutesData) {
  const width = doc.page.width - MARGIN * 2
  const title =
    "ACTA DE LA ASAMBLEA GENERAL " +
    `${TYPE_TITLES[data.assembly.type]} DE PROPIETARIOS`
  doc.font("Helvetica-Bold").fontSize(14).fillColor("black")
  doc.text(title, MARGIN, MARGIN, { width, align: "center" })
  doc.moveDown(0.3)
  if (data.assembly.firstCallAt) {
    doc.fontSize(11).text("REUNIÓN DE SEGUNDA CONVOCATORIA", {
      width,
      align: "center",
    })
  }
  doc.fontSize(12).text(data.condominium.name, { width, align: "center" })
  const place =
    `NIT ${data.condominium.taxId} · ${data.condominium.address}, ` +
    data.condominium.city
  doc.font("Helvetica").fontSize(9).fillColor(GRAY)
  doc.text(place, { width, align: "center" })
  doc.moveDown(0.3)
  doc.text(approvalText(data), { width, align: "center" })
}

function approvalText(data: MinutesData) {
  if (!data.approval) {
    return (
      "Borrador generado por Vivania: pendiente de revisión y aprobación " +
      "(art. 47, Ley 675 de 2001)."
    )
  }
  const how =
    data.approval.via === "ONLINE"
      ? "en línea por sus firmantes"
      : "con el acta firmada en papel"
  return sentence(
    `Aprobada el ${dateText(data.approval.at)}, ` +
      `${timeText(data.approval.at)}, ${how}`
  )
}

const signerNames = (data: MinutesData, role: SignerRole) =>
  data.signers
    .filter((signer) => signer.role === role)
    .map((signer) => signer.fullName)
    .join(", ")

function writeMeeting(w: MinutesWriter, data: MinutesData) {
  const { assembly, roll, notices } = data
  w.heading("Datos de la reunión")
  w.field("Fecha", dateText(assembly.scheduledAt))
  w.field("Hora anunciada", timeText(assembly.scheduledAt))
  w.field("Lugar", assembly.location)
  if (assembly.firstCallAt) {
    w.field(
      "Segunda convocatoria",
      `de la reunión del ${dateText(assembly.firstCallAt)}, que no ` +
        "tuvo quórum (art. 41)"
    )
  }
  if (assembly.convenedAt) {
    const failed = notices.failed > 0 ? ` (${notices.failed} sin entregar)` : ""
    w.field(
      "Convocatoria",
      `${dateText(assembly.convenedAt)}, por correo a ` +
        `${notices.sent + notices.failed} propietarios${failed}`
    )
  }
  w.field("Inicio", timeText(assembly.startedAt))
  w.field("Cierre", timeText(assembly.finishedAt))
  w.field(
    "Padrón",
    `${roll.units} unidades, ${roll.owners} propietarios, ` +
      `${percent(roll.coefficient)} de coeficientes`
  )
  for (const role of ["PRESIDENT", "SECRETARY", "COMMISSION"] as const) {
    const names = signerNames(data, role)
    if (names) w.field(SIGNER_ROLE_LABELS[role], names)
  }
}

function writeQuorum(w: MinutesWriter, data: MinutesData) {
  w.heading("Quórum de constitución")
  const start = quorumAtStart(data)
  const required = percent(data.rules.quorumPercent)
  if (!start) {
    w.paragraph(notInstalledText(data, required))
    return
  }
  const people = start.attendees === 1 ? "asistente" : "asistentes"
  const present =
    `Al iniciar, a las ${timeText(data.assembly.startedAt)}, estaban ` +
    `presentes ${start.attendees} ${people}`
  if (data.assembly.firstCallAt) {
    w.paragraph(
      `${present}, que representan a ${start.owners} propietarios, con ` +
        `el ${percent(start.percent)} de los coeficientes. En segunda ` +
        "convocatoria basta un número plural de propietarios, cualquiera " +
        "que sea el coeficiente: hubo quórum para deliberar y decidir " +
        "(art. 41)."
    )
    return
  }
  w.paragraph(
    `${present} con el ${percent(start.percent)} de los coeficientes. ` +
      `El reglamento exige más del ${required}: hubo quórum para ` +
      "deliberar y decidir (art. 45)."
  )
}

/** F4-05 (D-043): a meeting that never started, and what follows. */
function notInstalledText(data: MinutesData, required: string) {
  if (data.assembly.firstCallAt) {
    return (
      "La reunión de segunda convocatoria no se instaló: no asistió un " +
      "número plural de propietarios (art. 41)."
    )
  }
  const failed =
    "La asamblea no se instaló: el registro no alcanzó más del " +
    `${required} de los coeficientes y se dio por terminada sin ` +
    "quórum (art. 45)."
  const next = data.assembly.secondCallAt
  if (!next) return `${failed} Procede la segunda convocatoria (art. 41).`
  return (
    `${failed} Quedó convocada la reunión de segunda convocatoria para ` +
    `el ${dateText(next)}, a las ${timeText(next)} (art. 41).`
  )
}

function writeAttendees(w: MinutesWriter, data: MinutesData) {
  w.heading("Asistentes")
  const rows = data.attendees.map((attendee, index) => {
    const units = attendee.units.map((unit) =>
      unit.grantorName
        ? `${unit.label} (poder de ${unit.grantorName})`
        : unit.label
    )
    const method = attendee.method === "QR" ? "QR" : "Manual"
    return [
      String(index + 1),
      attendee.document
        ? `${attendee.fullName}\nC.C. ${attendee.document}`
        : attendee.fullName,
      units.join("\n"),
      percent(attendeeCoefficient(attendee)),
      `${timeText(attendee.registeredAt)} · ${method}`,
    ]
  })
  const total = data.attendees.reduce(
    (sum, attendee) => sum + attendeeCoefficient(attendee),
    0
  )
  rows.push(["", "Total registrado", "", percent(total), ""])
  w.table(
    [
      { title: "N.°", width: 28, align: "right" },
      { title: "Nombre", width: 150 },
      { title: "Unidades", width: 150 },
      { title: "Coeficiente", width: 70, align: "right" },
      { title: "Registro", width: 90 },
    ],
    rows
  )
}

function writeAgenda(w: MinutesWriter, data: MinutesData) {
  w.heading("Orden del día")
  for (const item of data.agenda) {
    const untreated = item.status === "PENDING" ? " (no se trató)" : ""
    w.paragraph(`${item.position}. ${item.title}${untreated}`)
  }
}

function votingLines(voting: MinutesVoting): string[] {
  const majority =
    voting.majority === "QUALIFIED"
      ? `calificada (${percent(voting.requiredPercent)} del padrón)`
      : "simple (más de la mitad de lo presente)"
  const people = voting.voters === 1 ? "persona" : "personas"
  // F5-02 (D-044): a secret voting only has totals.
  const kind = voting.secret ? "Votación secreta. " : ""
  const lines = [
    `${kind}Mayoría ${majority}. Abierta a las ${timeText(voting.openedAt)}, ` +
      `${sentence(`cerrada a las ${timeText(voting.closedAt)}`)} ` +
      `Votaron ${voting.voters} ${people}.`,
  ]
  if (voting.options.length > 0) {
    const answers = voting.options.map(
      (option, index) =>
        `«${option}»: ${weight(voting, voting.optionWeights[index] ?? 0)}`
    )
    lines.push(
      `${answers.join(" · ")} · Abstención: ` + weight(voting, voting.abstain)
    )
  } else {
    lines.push(
      `Sí: ${weight(voting, voting.yes)} · No: ` +
        `${weight(voting, voting.no)} · Abstención: ` +
        weight(voting, voting.abstain)
    )
  }
  lines.push(
    `Base ${weight(voting, voting.base)}; se necesitaba ` +
      `${voting.majority === "QUALIFIED" ? "al menos" : "más de"} ` +
      `${weight(voting, voting.required)}. Resultado: ` +
      `${votingOutcome(voting)}.`
  )
  return lines
}

/** F5-03 (D-044): proposals raised while the item was treated. */
function proposalLines(proposals: MinutesProposal[]): string[] {
  return proposals.map((proposal) => {
    const detail = proposal.description ? ` ${proposal.description}` : ""
    const withdrawn = proposal.withdrawn ? " Fue retirada." : ""
    return (
      `Proposición ${proposal.number}, de ${proposal.proposerName}: ` +
      `${sentence(proposal.title)}${detail}${withdrawn}`
    )
  })
}

function writeProceedings(w: MinutesWriter, data: MinutesData) {
  w.heading("Desarrollo de la reunión")
  for (const item of data.agenda) {
    w.space()
    w.paragraph(`${item.position}. ${item.title}`, { bold: true, keep: 40 })
    if (item.status === "PENDING") {
      w.paragraph("No se trató.", { gray: true })
      continue
    }
    w.paragraph(
      sentence(`De ${timeText(item.startedAt)} a ${timeText(item.finishedAt)}`),
      { gray: true }
    )
    if (item.description) w.paragraph(item.description)
    if (item.summary) w.paragraph(item.summary)
    for (const line of proposalLines(item.proposals)) w.paragraph(line)
    for (const voting of item.votings) {
      const proposal = voting.proposalNumber
        ? ` (proposición ${voting.proposalNumber})`
        : ""
      w.paragraph(`Votación${proposal}: ${voting.question}`, {
        bold: true,
        keep: 30,
      })
      for (const line of votingLines(voting)) w.paragraph(line)
    }
  }
}

function writeContinuity(w: MinutesWriter, data: MinutesData) {
  w.heading("Continuidad del quórum (art. 42)")
  w.paragraph(quorumContinuity(data))
  if (data.verifications.length > 0) {
    w.table(
      [
        { title: "N.°", width: 30, align: "right" },
        { title: "Abierta", width: 70 },
        { title: "Cerrada", width: 70 },
        { title: "Confirmaron", width: 75, align: "right" },
        { title: "Ausentes", width: 65, align: "right" },
        { title: "Presente", width: 80, align: "right" },
        { title: "Quórum", width: 55, align: "center" },
      ],
      data.verifications.map((v) => [
        String(v.number),
        timeText(v.openedAt),
        timeText(v.closedAt),
        String(v.confirmed),
        String(v.absent),
        percent(v.presentPercent),
        v.reached ? "Sí" : "No",
      ])
    )
  }
  if (data.pauses.length > 0) {
    const lines = data.pauses.map((pause) =>
      pause.kind === "SUSPENDED"
        ? `Suspendida a las ${timeText(pause.at)} por ${pause.byName}.`
        : `Reanudada a las ${timeText(pause.at)} por ${pause.byName}.`
    )
    w.paragraph(lines.join(" "))
  }
  if (data.moves.length > 0) {
    w.paragraph("Salidas y regresos registrados:", { bold: true })
    w.table(
      [
        { title: "Hora", width: 70 },
        { title: "Asistente", width: 200 },
        { title: "Movimiento", width: 80 },
        { title: "Registrado", width: 100 },
      ],
      data.moves.map((move) => [
        timeText(move.at),
        move.attendeeName,
        move.kind === "LEFT" ? "Salida" : "Regreso",
        move.selfService ? "Desde su celular" : "En la mesa",
      ])
    )
  }
}

function writeClosing(w: MinutesWriter, data: MinutesData) {
  w.heading("Cierre")
  const pending = data.agenda.filter((item) => item.status === "PENDING")
  const at = timeText(data.assembly.finishedAt)
  if (!data.assembly.startedAt) {
    w.paragraph(sentence(`La reunión se dio por terminada a las ${at}`))
  } else if (pending.length === 0) {
    w.paragraph(
      sentence(
        "Agotado el orden del día, la asamblea se dio por terminada a " +
          `las ${at}`
      )
    )
  } else {
    const numbers = pending.map((item) => item.position).join(", ")
    const left =
      pending.length === 1
        ? `quedó sin tratar el punto ${numbers}`
        : `quedaron sin tratar los puntos ${numbers}`
    w.paragraph(`La asamblea se dio por terminada a las ${at}; ${left}.`)
  }
  w.signatures(signatureBlocks(data))
}

function writeObservations(w: MinutesWriter, data: MinutesData) {
  if (!data.observations) return
  w.heading("Observaciones")
  w.paragraph(data.observations)
}

/** Blank lines for president and secretary until they are chosen. */
function signatureBlocks(data: MinutesData): MinutesSigner[] {
  if (data.signers.length === 0) {
    return [
      { fullName: "", label: "Presidente de la asamblea", note: null },
      { fullName: "", label: "Secretario de la asamblea", note: null },
    ]
  }
  return data.signers.map((signer) => ({
    fullName: signer.fullName,
    label:
      signer.role === "COMMISSION"
        ? "Comisión verificadora"
        : `${SIGNER_ROLE_LABELS[signer.role]} de la asamblea`,
    note: signer.approvedAt
      ? `Aprobó en línea el ${shortDate(signer.approvedAt)}, ` +
        timeText(signer.approvedAt)
      : null,
  }))
}

function writeFooters(doc: Doc, data: MinutesData) {
  const range = doc.bufferedPageRange()
  const at = data.generatedAt
  const generated = `${dateText(at)}, ${timeText(at)}`
  const seal = data.seal.lastHash
    ? `Bitácora de auditoría: ${data.seal.entries} registros, sello ` +
      `${data.seal.lastHash.slice(0, 16)}` +
      (data.seal.intact ? "" : " (cadena alterada)")
    : "Sin bitácora de auditoría"
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(range.start + index)
    const width = doc.page.width - MARGIN * 2
    const y = doc.page.height - MARGIN + 6
    // Writing below the bottom margin must not add a page.
    const bottomMargin = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    doc.font("Helvetica").fontSize(7.5).fillColor(GRAY)
    doc.text(`Generada el ${generated} · ${seal}`, MARGIN, y, {
      width: width - 70,
      lineBreak: false,
    })
    doc.text(`Página ${index + 1} de ${range.count}`, MARGIN, y, {
      width,
      align: "right",
      lineBreak: false,
    })
    doc.page.margins.bottom = bottomMargin
  }
}

export function renderMinutesPdf(data: MinutesData): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "LETTER",
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: `Acta de asamblea - ${data.condominium.name}`,
      Author: "Vivania",
    },
  })
  const chunks: Buffer[] = []
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })
  const writer = new MinutesWriter(doc)
  writeHeader(doc, data)
  writeMeeting(writer, data)
  writeQuorum(writer, data)
  writeAttendees(writer, data)
  writeAgenda(writer, data)
  writeProceedings(writer, data)
  writeContinuity(writer, data)
  writeObservations(writer, data)
  writeClosing(writer, data)
  writeFooters(doc, data)
  doc.end()
  return done
}
