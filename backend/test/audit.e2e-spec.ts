import { NestFastifyApplication } from '@nestjs/platform-fastify'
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
const DESK_BROWSER = 'Mozilla/5.0 (Windows NT 10.0) Chrome/131 Mesa'
const PHONE_BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1) Safari'

interface AuditBody {
  intact: boolean
  brokenAt: number | null
  lastHash: string | null
  entries: {
    seq: number
    kind: string
    actorName: string
    attendeeName: string | null
    device: string | null
    userAgent: string | null
    detail: Record<string, unknown>
    hash: string
  }[]
}

/**
 * F4-04 (D-039): every check-in, presence check and vote lands in an
 * append-only trail chained by hashes, with time and device.
 */
describe('Registro de auditoría (e2e)', () => {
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

  const send = (method: 'get' | 'post', token: string, url: string) => {
    const agent = request(server())
    return agent[method](url)
      .set('Authorization', `Bearer ${token}`)
      .set('User-Agent', DESK_BROWSER)
  }
  const pass = (url: string, body: object) =>
    request(server())
      .post(`/attendance/${url}`)
      .set('User-Agent', PHONE_BROWSER)
      .send(body)

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    condo = await fixtures.condominium('AUD', 3)
    for (const label of ['admin', 'operador', 'ana', 'bruno']) {
      users[label] = await fixtures.user(`aud-${label}`)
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
    // The trail goes away with its assembly (cascade), never alone.
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('encadena registro, verificación y votos', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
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
        .send({
          title: 'Presupuesto',
          vote: { question: '¿Aprueba el presupuesto?', majority: 'SIMPLE' },
        })
        .expect(201)).body as { id: string }
    ).id
    await send('post', admin, `${base}/convene`).expect(200)

    const labels = ['ana', 'bruno']
    const tokens: Record<string, string> = {}
    for (const label of labels) {
      const session = await tokenFor(users[label].email)
      const mine = await send('get', session, `${base}/mine`).expect(200)
      tokens[label] = (mine.body as { qr: { token: string } }).qr.token
    }
    const phone = (label: string) => ({
      token: tokens[label],
      deviceKey: `phone-${label}-0123456789abcdef`,
    })
    await send('post', admin, `${base}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    const attendees: Record<string, string> = {}
    for (const label of labels) {
      const registered = await send('post', operator, `${base}/desk/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)
      attendees[label] = (registered.body as { id: string }).id
      await pass('pass', phone(label)).expect(200)
    }
    await send('post', admin, `${base}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)
    const agenda = `${base}/agenda/${item}`
    await send('post', admin, `${agenda}/start`).expect(200)
    const opened = await send('post', admin, `${agenda}/voting`).expect(201)
    const votingId = (opened.body as { id: string }).id
    const code = (
      (await send('get', admin, `${base}/verifications/current/code`)
        .expect(200)).body as { code: string }
    ).code
    // Two phones at the same time: the chain keeps one order.
    await Promise.all(
      labels.map((label) =>
        pass('confirm', { ...phone(label), code }).expect(200),
      ),
    )
    await Promise.all([
      pass('vote', { ...phone('ana'), votingId, choice: 'YES' }).expect(200),
      pass('vote', { ...phone('bruno'), votingId, choice: 'NO' }).expect(200),
    ])
    await send('post', admin, `${agenda}/voting/close`).expect(200)
    await send(
      'post',
      operator,
      `${base}/desk/attendees/${attendees.bruno}/leave`,
    ).expect(200)

    const denied = await send('get', operator, `${base}/audit`)
    expect(denied.status).toBe(422)
    expect(denied.body).toMatchObject({ code: 'Auth.NoAutorizado' })

    const audit = (await send('get', admin, `${base}/audit`).expect(200))
      .body as AuditBody
    expect(audit.intact).toBe(true)
    expect(audit.brokenAt).toBeNull()
    const kinds = audit.entries.map((entry) => entry.kind)
    expect(audit.entries.map((entry) => entry.seq)).toEqual(
      kinds.map((_, index) => index + 1),
    )
    expect(audit.lastHash).toBe(audit.entries.at(-1)?.hash)
    const count = (kind: string) => kinds.filter((k) => k === kind).length
    expect(count('REGISTRATION_OPENED')).toBe(1)
    expect(count('CHECK_IN')).toBe(2)
    expect(count('DEVICE_BOUND')).toBe(2)
    expect(count('VERIFICATION_OPENED')).toBe(1)
    expect(count('PRESENCE_CONFIRMED')).toBe(2)
    expect(count('BALLOT')).toBe(2)
    expect(count('VERIFICATION_CLOSED')).toBe(1)
    expect(count('VOTING_CLOSED')).toBe(1)
    expect(count('LEFT')).toBe(1)

    const checkIn = audit.entries.find((entry) => entry.kind === 'CHECK_IN')
    expect(checkIn?.attendeeName).toBeTruthy()
    expect(checkIn).toMatchObject({
      userAgent: DESK_BROWSER,
      device: null,
      detail: { method: 'MANUAL' },
    })
    const ballot = audit.entries.find(
      (entry) => entry.kind === 'BALLOT' && entry.detail.answer === 'Sí',
    )
    expect(ballot).toMatchObject({
      userAgent: PHONE_BROWSER,
      detail: { choice: 'YES', votingId },
    })
    expect(ballot?.device).toMatch(/^[0-9a-f]{8}$/)
    const closed = audit.entries.find(
      (entry) => entry.kind === 'VOTING_CLOSED',
    )
    expect(closed?.detail).toMatchObject({ voters: 2, item: 'Presupuesto' })

    // Append-only: the database refuses to change or remove an entry.
    await expect(
      pool.query(
        `UPDATE "AssemblyAudit" SET "actor_name" = 'Otro'
         WHERE "assembly_id" = $1`,
        [id],
      ),
    ).rejects.toThrow(/append-only/)
    await expect(
      pool.query('DELETE FROM "AssemblyAudit" WHERE "assembly_id" = $1', [
        id,
      ]),
    ).rejects.toThrow(/append-only/)

    // F4-01 (D-040): the minutes only once the assembly finished.
    const early = await send('get', admin, `${base}/minutes`)
    expect(early.status).toBe(422)
    expect(early.body).toMatchObject({ code: 'Assembly.NotFinished' })
    await send('post', admin, `${agenda}/finish`).expect(200)
    await send('post', admin, `${base}/transition`)
      .send({ status: 'FINISHED' })
      .expect(200)
    const minutes = await send('get', operator, `${base}/minutes`)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => done(null, Buffer.concat(chunks)))
      })
      .expect(200)
    expect(minutes.headers['content-type']).toBe('application/pdf')
    expect(minutes.headers['content-disposition']).toMatch(/Acta/)
    const pdf = minutes.body as Buffer
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  })
})
