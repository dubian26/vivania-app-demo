import {
  quorumAtStart,
  quorumContinuity,
  votingOutcome,
  type MinutesData,
  type MinutesVoting,
} from '@/application/assembly/minutes'
import { renderAssemblyWorkbook } from '@/infrastructure/excel/assembly-workbook'
import { renderMinutesPdf } from '@/infrastructure/pdf/minutes-pdf'
import ExcelJS from 'exceljs'
import { writeFileSync } from 'node:fs'

const at = (time: string) => new Date(`2026-12-12T${time}:00-05:00`)

const voting = (over: Partial<MinutesVoting> = {}): MinutesVoting => ({
  question: '¿Aprueba el presupuesto de 2027?',
  majority: 'SIMPLE',
  options: [],
  basis: 'COEFFICIENT',
  planned: true,
  secret: false,
  proposalNumber: null,
  openedAt: at('19:40'),
  closedAt: at('19:45'),
  voters: 3,
  yes: 40,
  no: 10,
  abstain: 5,
  optionWeights: [],
  winner: null,
  base: 55,
  required: 27.5,
  requiredPercent: 50,
  approved: true,
  noQuorum: false,
  ...over,
})

const minutesFixture = (): MinutesData => ({
  condominium: {
    name: 'Conjunto Los Almendros',
    taxId: '900123456-7',
    address: 'Calle 10 # 20-30',
    city: 'Medellín',
  },
  assembly: {
    type: 'ORDINARY',
    location: 'Salón comunal',
    scheduledAt: at('19:00'),
    convenedAt: new Date('2026-11-20T10:00:00-05:00'),
    startedAt: at('19:10'),
    finishedAt: at('21:05'),
    firstCallAt: null,
    secondCallAt: null,
  },
  rules: {
    quorumPercent: 50,
    qualifiedMajorityPercent: 70,
    votingBasis: 'COEFFICIENT',
  },
  roll: { units: 4, coefficient: 100, owners: 4 },
  notices: { sent: 4, failed: 0 },
  attendees: [
    {
      id: 'a1',
      fullName: 'Adriana Romero',
      document: null,
      method: 'QR',
      registeredAt: at('18:50'),
      owners: 1,
      units: [{ label: 'T1-101', coefficient: 30, grantorName: null }],
    },
    {
      id: 'a2',
      fullName: 'Bruno Díaz',
      document: '1020304050',
      method: 'MANUAL',
      registeredAt: at('19:05'),
      owners: 1,
      units: [
        { label: 'T1-102', coefficient: 15, grantorName: null },
        { label: 'T2-201', coefficient: 10, grantorName: 'Carla Ruiz' },
      ],
    },
    {
      id: 'a3',
      fullName: 'Daniel Mora',
      document: null,
      method: 'QR',
      registeredAt: at('19:30'),
      owners: 1,
      units: [{ label: 'T2-202', coefficient: 20, grantorName: null }],
    },
  ],
  moves: [
    {
      attendeeId: 'a2',
      attendeeName: 'Bruno Díaz',
      kind: 'LEFT',
      at: at('20:10'),
      selfService: true,
    },
    {
      attendeeId: 'a2',
      attendeeName: 'Bruno Díaz',
      kind: 'RETURNED',
      at: at('20:30'),
      selfService: false,
    },
  ],
  agenda: [
    {
      position: 1,
      title: 'Verificación del quórum',
      description: null,
      summary: null,
      status: 'FINISHED',
      startedAt: at('19:10'),
      finishedAt: at('19:15'),
      votings: [],
      proposals: [],
    },
    {
      position: 2,
      title: 'Presupuesto 2027',
      description: 'Presentación del presupuesto por la administración.',
      summary: 'La asamblea pidió detallar el rubro de mantenimiento.',
      status: 'FINISHED',
      startedAt: at('19:15'),
      finishedAt: at('20:00'),
      votings: [voting()],
      proposals: [],
    },
    {
      position: 3,
      title: 'Elección del consejo',
      description: null,
      summary: null,
      status: 'FINISHED',
      startedAt: at('20:00'),
      finishedAt: at('21:00'),
      votings: [
        voting({
          question: '¿Quién preside el consejo?',
          options: ['Adriana', 'Daniel'],
          optionWeights: [45, 20],
          winner: 0,
          yes: 0,
          no: 0,
        }),
        voting({
          question: '¿Aprueba cambiar la fachada?',
          majority: 'QUALIFIED',
          base: 100,
          required: 70,
          requiredPercent: 70,
          yes: 50,
          approved: false,
          secret: true,
          proposalNumber: 1,
        }),
      ],
      proposals: [
        {
          number: 1,
          title: 'Cambiar el color de la fachada',
          description: null,
          proposerName: 'Daniel Ruiz',
          withdrawn: false,
        },
      ],
    },
    {
      position: 4,
      title: 'Proposiciones y varios',
      description: null,
      summary: null,
      status: 'PENDING',
      startedAt: null,
      finishedAt: null,
      votings: [],
      proposals: [],
    },
  ],
  verifications: [
    {
      number: 1,
      openedAt: at('19:40'),
      closedAt: at('19:42'),
      confirmed: 3,
      absent: 0,
      presentPercent: 75,
      reached: true,
    },
  ],
  pauses: [
    { kind: 'SUSPENDED', at: at('20:10'), byName: 'Natalia Pérez' },
    { kind: 'RESUMED', at: at('20:25'), byName: 'Natalia Pérez' },
  ],
  signers: [
    { role: 'PRESIDENT', fullName: 'Adriana Romero', approvedAt: null },
    { role: 'SECRETARY', fullName: 'Bruno Díaz', approvedAt: null },
    { role: 'COMMISSION', fullName: 'Daniel Mora', approvedAt: null },
  ],
  observations: 'Se pidió publicar el informe en la cartelera.',
  approval: null,
  seal: { entries: 18, lastHash: 'ab12cd34ef56ab78cd90', intact: true },
  generatedAt: at('21:10'),
})

describe('acta (F4-01, F4-07)', () => {
  it('cuenta el quórum de constitución con los presentes al iniciar', () => {
    const start = quorumAtStart(minutesFixture())
    // Daniel llegó después del inicio.
    expect(start).toMatchObject({ attendees: 2, percent: 55, reached: true })
  })

  it('no cuenta a quien había salido al iniciar', () => {
    const data = minutesFixture()
    data.moves.unshift({
      attendeeId: 'a1',
      attendeeName: 'Adriana Romero',
      kind: 'LEFT',
      at: at('19:00'),
      selfService: false,
    })
    expect(quorumAtStart(data)).toMatchObject({ percent: 25, reached: false })
  })

  it('sin inicio no hay quórum de constitución', () => {
    const data = minutesFixture()
    data.assembly.startedAt = null
    expect(quorumAtStart(data)).toBeNull()
  })

  it('resume la continuidad del quórum (art. 42)', () => {
    const data = minutesFixture()
    expect(quorumContinuity(data)).toMatch(/se mantuvo en la verificación de presencia/)
    data.verifications.push({
      ...data.verifications[0],
      number: 2,
      reached: false,
    })
    expect(quorumContinuity(data)).toMatch(/no se alcanzó en la verif.* 2/)
    data.verifications = []
    expect(quorumContinuity(data)).toMatch(/No se hicieron/)
  })

  it('describe el resultado de cada votación', () => {
    expect(votingOutcome(voting())).toBe('Aprobada')
    expect(votingOutcome(voting({ approved: false }))).toBe('No aprobada')
    expect(votingOutcome(voting({ noQuorum: true }))).toBe(
      'Sin quórum: sin efecto',
    )
    expect(votingOutcome(voting({ closedAt: null }))).toBe('Sin cerrar')
    const choice = voting({ options: ['A', 'B'], winner: null })
    expect(votingOutcome(choice)).toBe('Sin decisión')
    expect(votingOutcome({ ...choice, winner: 1 })).toBe('Gana «B»')
  })

  it('genera un PDF', async () => {
    const pdf = await renderMinutesPdf(minutesFixture())
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
    // MINUTES_PDF=/tmp/acta.pdf pnpm test minutes, to look at it.
    if (process.env.MINUTES_PDF) writeFileSync(process.env.MINUTES_PDF, pdf)
  })

  it('genera el acta aprobada con las firmas en línea', async () => {
    const data = minutesFixture()
    const at = new Date('2026-12-14T10:00:00-05:00')
    data.signers = data.signers.map((signer) => ({
      ...signer,
      approvedAt: at,
    }))
    data.approval = { at, via: 'ONLINE' }
    const pdf = await renderMinutesPdf(data)
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
    const out = process.env.MINUTES_PDF
    if (out) writeFileSync(out.replace('.pdf', '-aprobada.pdf'), pdf)
  })
})

describe('acta de segunda convocatoria (F4-05)', () => {
  it('cuenta propietarios en vez de coeficientes', () => {
    const data = minutesFixture()
    data.assembly.firstCallAt = new Date('2026-12-08T19:00:00-05:00')
    data.rules.quorumPercent = 90
    expect(quorumAtStart(data)).toMatchObject({ owners: 2, reached: true })
  })

  it('genera el acta de la reunión sin quórum y de la segunda', async () => {
    const failed = minutesFixture()
    failed.assembly.startedAt = null
    failed.assembly.secondCallAt = new Date('2026-12-16T20:00:00-05:00')
    const second = minutesFixture()
    second.assembly.firstCallAt = new Date('2026-12-11T19:00:00-05:00')
    for (const data of [failed, second]) {
      const pdf = await renderMinutesPdf(data)
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
    }
  })
})

describe('Excel de la asamblea (F4-06)', () => {
  const load = async (data: MinutesData) => {
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(await renderAssemblyWorkbook(data))
    return book
  }

  it('una fila de asistencia por unidad, con el poder', async () => {
    const book = await load(minutesFixture())
    const ws = book.getWorksheet('Asistencia')!
    // Header + 4 units + total.
    expect(ws.rowCount).toBe(6)
    const proxy = ws.getRow(4)
    expect(proxy.getCell(4).value).toBe('T2-201')
    expect(proxy.getCell(6).value).toBe('Carla Ruiz')
    expect(ws.getRow(6).getCell(5).value).toBe(75)
  })

  it('escribe las horas de Colombia', async () => {
    const book = await load(minutesFixture())
    const cell = book.getWorksheet('Verificaciones')!.getRow(2).getCell(2)
    const value = cell.value as Date
    // 19:40 in Bogotá is shown as 19:40, whatever the server zone.
    expect(value.getUTCHours()).toBe(19)
    expect(value.getUTCMinutes()).toBe(40)
  })

  it('cada votación con su resultado', async () => {
    const book = await load(minutesFixture())
    const ws = book.getWorksheet('Votaciones')!
    const results = ws.getColumn(15).values.slice(2)
    expect(results).toEqual(['Aprobada', 'Gana «Adriana»', 'No aprobada'])
    const options = ws.getRow(3).getCell(12).value
    expect(options).toBe('Adriana: 45 · Daniel: 20')
    // F5-02/F5-03: secret or nominal, and the proposal it decided.
    expect(ws.getColumn(4).values.slice(2)).toEqual([
      'Nominal',
      'Nominal',
      'Secreto',
    ])
    expect(ws.getRow(4).getCell(2).value).toBe(
      '(Proposición 1) ¿Aprueba cambiar la fachada?',
    )
  })

  it('lista las proposiciones de la sesión', async () => {
    const book = await load(minutesFixture())
    const ws = book.getWorksheet('Proposiciones')!
    const row = ws.getRow(2)
    expect(row.getCell(1).value).toBe(1)
    expect(row.getCell(3).value).toBe('Cambiar el color de la fachada')
    expect(row.getCell(5).value).toBe('Daniel Ruiz')
    expect(row.getCell(6).value).toBe('Registrada')
  })
})
