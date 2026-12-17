import {
  quorumAtStart,
  quorumContinuity,
  votingOutcome,
  type MinutesData,
  type MinutesVoting,
} from '@/application/assembly/minutes'
import { renderMinutesPdf } from '@/infrastructure/pdf/minutes-pdf'
import { writeFileSync } from 'node:fs'

const at = (time: string) => new Date(`2026-12-12T${time}:00-05:00`)

const voting = (over: Partial<MinutesVoting> = {}): MinutesVoting => ({
  question: '¿Aprueba el presupuesto de 2027?',
  majority: 'SIMPLE',
  options: [],
  basis: 'COEFFICIENT',
  planned: true,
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
      units: [{ label: 'T1-101', coefficient: 30, grantorName: null }],
    },
    {
      id: 'a2',
      fullName: 'Bruno Díaz',
      document: '1020304050',
      method: 'MANUAL',
      registeredAt: at('19:05'),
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
        }),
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
