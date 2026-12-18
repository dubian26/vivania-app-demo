import { NestFastifyApplication } from '@nestjs/platform-fastify'
import ExcelJS from 'exceljs'
import { createHash } from 'node:crypto'
import { Pool } from 'pg'
import request from 'supertest'

import {
  cookieValue,
  createApp,
  createPool,
  FixtureCondominium,
  Fixtures,
  PASSWORD,
  ROLE_CONDOMINIUM_ADMIN,
  ROLE_OWNER,
} from './e2e-fixtures'

const ROLE_DESK_OPERATOR = 'a0000000-0000-4000-8000-000000000006'

interface ReviewBody {
  status: string
  signers: { role: string; fullName: string; approvedAt: string | null }[]
  attendees: { id: string; fullName: string }[]
  items: { id: string; treated: boolean }[]
  onlineApproval: boolean
  pdfHash: string | null
  approvedVia: string | null
}

/**
 * F4-02/F4-03 (D-041): the administration picks the signers among the
 * attendees, they approve the minutes from "Mis asambleas" and the last
 * approval freezes the PDF with its hash and publishes it.
 */
describe('Revisión y aprobación del acta (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures
  let condo: FixtureCondominium
  const users: Record<string, { id: string; email: string }> = {}

  const server = () => app.getHttpServer()

  async function tokenFor(email: string) {
    const login = await request(server())
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201)
    const token = cookieValue(login, 'accessToken')
    const switched = await request(server())
      .post('/auth/switch-condominium')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId: condo.id })
      .expect(200)
    const next = cookieValue(switched, 'accessToken')
    if (!next) throw new Error('El cambio no devolvió accessToken')
    return next
  }

  const send = (
    method: 'get' | 'post' | 'put',
    token: string,
    url: string,
  ) => {
    const agent = request(server())
    return agent[method](url).set('Authorization', `Bearer ${token}`)
  }
  const pdf = (token: string, url: string) =>
    send('get', token, url)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => done(null, Buffer.concat(chunks)))
      })

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    condo = await fixtures.condominium('ACT', 3)
    for (const label of ['admin', 'operador', 'ana', 'bruno']) {
      users[label] = await fixtures.user(`act-${label}`)
    }
    await fixtures.membership(users.admin.id, condo.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(users.operador.id, condo.id, ROLE_DESK_OPERATOR)
    for (const [index, label] of ['ana', 'bruno'].entries()) {
      await fixtures.membership(users[label].id, condo.id, ROLE_OWNER)
      await fixtures.owner(users[label].id, condo.units[index].id)
    }
    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('elige firmantes, aprueba en línea y publica el acta', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
    const ana = await tokenFor(users.ana.email)
    const bruno = await tokenFor(users.bruno.email)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-09-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    const base = `/assemblies/${id}`
    const item = (
      (await send('post', admin, `${base}/agenda`)
        .send({ title: 'Informe de gestión' })
        .expect(201)).body as { id: string }
    ).id
    await send('post', admin, `${base}/convene`).expect(200)
    await send('post', admin, `${base}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    for (const label of ['ana', 'bruno']) {
      await send('post', operator, `${base}/desk/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)
    }
    await send('post', admin, `${base}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)

    // Only once the assembly finished.
    const early = await send('get', admin, `${base}/minutes/review`)
    expect(early.body).toMatchObject({ code: 'Assembly.NotFinished' })
    await send('post', admin, `${base}/agenda/${item}/start`).expect(200)
    await send('post', admin, `${base}/agenda/${item}/finish`).expect(200)
    await send('post', admin, `${base}/transition`)
      .send({ status: 'FINISHED' })
      .expect(200)

    const denied = await send('get', operator, `${base}/minutes/review`)
    expect(denied.body).toMatchObject({ code: 'Auth.NoAutorizado' })
    const draft = (await send('get', admin, `${base}/minutes/review`)
      .expect(200)).body as ReviewBody
    expect(draft.status).toBe('DRAFT')
    expect(draft.items).toEqual([expect.objectContaining({ treated: true })])
    const attendee = (label: string) => {
      const found = draft.attendees.find((a) =>
        a.fullName.endsWith(`act-${label}`),
      )
      if (!found) throw new Error(`Sin asistente ${label}`)
      return found.id
    }
    const anaId = attendee('ana')
    const brunoId = attendee('bruno')

    const repeated = await send('put', admin, `${base}/minutes/review`).send({
      presidentId: anaId,
      secretaryId: anaId,
      commissionIds: [],
      summaries: {},
      observations: null,
    })
    expect(repeated.body).toMatchObject({ code: 'Minutes.SignerRepeated' })
    const notSubmitted = await send('post', admin, `${base}/minutes/submit`)
    expect(notSubmitted.body).toMatchObject({
      code: 'Minutes.SignersMissing',
    })
    await send('put', admin, `${base}/minutes/review`)
      .send({
        presidentId: anaId,
        secretaryId: brunoId,
        commissionIds: [],
        summaries: { [item]: 'La administradora presentó el informe.' },
        observations: 'Sin observaciones.',
      })
      .expect(200)
    const notYet = await send('post', bruno, `${base}/mine/minutes/approve`)
    expect(notYet.body).toMatchObject({ code: 'Minutes.NotInReview' })
    const hidden = await send('get', ana, `${base}/mine/minutes`)
    expect(hidden.body).toMatchObject({ code: 'Minutes.NotPublished' })

    await send('post', admin, `${base}/minutes/submit`).expect(200)
    const mine = (await send('get', ana, `${base}/mine`).expect(200))
      .body as { minutes: Record<string, unknown> }
    expect(mine.minutes).toMatchObject({
      published: false,
      inReview: true,
      role: 'PRESIDENT',
      approvedAt: null,
    })
    // A signer reads the draft before approving.
    const signerDraft = await pdf(ana, `${base}/mine/minutes`).expect(200)
    expect(signerDraft.headers['content-type']).toBe('application/pdf')

    const first = await send('post', ana, `${base}/mine/minutes/approve`)
      .expect(200)
    expect(first.body).toMatchObject({ message: 'Aprobaste el acta.' })
    const again = await send('post', ana, `${base}/mine/minutes/approve`)
    expect(again.body).toMatchObject({ code: 'Minutes.AlreadyApproved' })
    const last = await send('post', bruno, `${base}/mine/minutes/approve`)
      .expect(200)
    expect((last.body as { message: string }).message).toMatch(/publicada/)

    const approved = (await send('get', admin, `${base}/minutes/review`)
      .expect(200)).body as ReviewBody
    expect(approved).toMatchObject({
      status: 'APPROVED',
      approvedVia: 'ONLINE',
    })
    expect(approved.signers.every((s) => s.approvedAt)).toBe(true)
    // The frozen PDF is served as stored: its hash matches.
    const frozen = await pdf(operator, `${base}/minutes`).expect(200)
    const hash = createHash('sha256')
      .update(frozen.body as Buffer)
      .digest('hex')
    expect(hash).toBe(approved.pdfHash)
    const published = await pdf(bruno, `${base}/mine/minutes`).expect(200)
    expect(Buffer.compare(published.body as Buffer, frozen.body as Buffer))
      .toBe(0)

    const locked = await send('put', admin, `${base}/minutes/review`).send({
      presidentId: anaId,
      secretaryId: brunoId,
      commissionIds: [],
      summaries: {},
      observations: null,
    })
    expect(locked.body).toMatchObject({ code: 'Minutes.Approved' })

    const audit = (await send('get', admin, `${base}/audit`).expect(200))
      .body as { intact: boolean; entries: { kind: string }[] }
    expect(audit.intact).toBe(true)
    const kinds = audit.entries.map((entry) => entry.kind)
    expect(kinds.filter((k) => k === 'MINUTES_SIGNER_APPROVED')).toHaveLength(2)
    expect(kinds).toEqual(
      expect.arrayContaining(['MINUTES_SUBMITTED', 'MINUTES_APPROVED']),
    )

    // F4-06 (D-042): the same assembly as an Excel workbook.
    const report = await pdf(operator, `${base}/report`).expect(200)
    expect(report.headers['content-type']).toMatch(/spreadsheetml/)
    expect(report.headers['content-disposition']).toMatch(/\.xlsx/)
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(report.body as Buffer)
    expect(book.worksheets.map((ws) => ws.name)).toEqual([
      'Resumen',
      'Asistencia',
      'Entradas y salidas',
      'Verificaciones',
      'Orden del día',
      'Votaciones',
      'Proposiciones',
    ])
    const attendance = book.getWorksheet('Asistencia')!
    const names = attendance
      .getColumn(2)
      .values.slice(2)
      .filter((name) => name !== 'Total registrado')
    expect(names).toHaveLength(2)
    const summary = book.getWorksheet('Resumen')!
    const state = summary
      .getColumn(1)
      .values.findIndex((label) => label === 'Acta')
    expect(summary.getRow(state).getCell(2).value).toBe('Aprobada en línea')
  })
})
