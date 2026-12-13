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

interface PreviewBody {
  subject: string
  fullName: string
  canRegister: boolean
  coefficient: number
  alerts: string[]
  units: { number: string; takenBy: string | null; grantorName: string | null }[]
}

interface AttendeesBody {
  totals: { attendees: number; units: number; coefficient: number }
  attendees: { fullName: string; method: string; registeredName: string }[]
}

/**
 * F3-01/F3-02/F3-03 (D-030): the desk registers by QR and by hand, once
 * per person and unit, even with two desks at the same time.
 */
describe('Mesa de registro (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures
  let gamma: FixtureCondominium
  let beta: FixtureCondominium
  const users: Record<string, { id: string; email: string }> = {}

  const server = () => app.getHttpServer()

  async function tokenFor(email: string, condominiumId: string) {
    const login = await request(server())
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201)
    const token = cookieValue(login, 'accessToken')
    const switched = await request(server())
      .post('/auth/switch-condominium')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId })
      .expect(200)
    const next = cookieValue(switched, 'accessToken')
    if (!next) throw new Error('El cambio no devolvió accessToken')
    return next
  }

  const send = (method: 'get' | 'post' | 'put', token: string, url: string) =>
    request(server())[method](url).set('Authorization', `Bearer ${token}`)

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    gamma = await fixtures.condominium('MSA', 3)
    beta = await fixtures.condominium('MSB', 1)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla',
      'dario', 'admin-b']) {
      users[label] = await fixtures.user(`mesa-${label}`)
    }
    const member = (label: string, role: string, condominium = gamma) =>
      fixtures.membership(users[label].id, condominium.id, role)
    await member('admin', ROLE_CONDOMINIUM_ADMIN)
    await member('operador', ROLE_DESK_OPERATOR)
    for (const label of ['ana', 'bruno', 'carla', 'dario']) {
      await member(label, ROLE_OWNER)
    }
    await member('admin-b', ROLE_CONDOMINIUM_ADMIN, beta)
    await fixtures.owner(users.ana.id, gamma.units[0].id)
    // Bruno and Carla share unit 2: it counts once.
    await fixtures.owner(users.bruno.id, gamma.units[1].id)
    await fixtures.owner(users.carla.id, gamma.units[1].id)
    await fixtures.owner(users.dario.id, gamma.units[2].id)
    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('registra por QR, a mano y una sola vez por unidad', async () => {
    const admin = await tokenFor(users.admin.email, gamma.id)
    const operator = await tokenFor(users.operador.email, gamma.id)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-05-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    const desk = `/assemblies/${id}/desk`
    await send('post', admin, `/assemblies/${id}/convene`).expect(200)

    // Darío delegates in a holder without an account.
    const dario = await tokenFor(users.dario.email, gamma.id)
    await send('post', dario, `/assemblies/${id}/proxies/mine`)
      .send({
        holderName: 'Marta Ruiz',
        holderDocument: '80123456',
        holderEmail: 'marta.mesa.e2e@example.com',
      })
      .expect(201)
    const proxies = await send('get', admin, `/assemblies/${id}/proxies`)
      .expect(200)
    const proxyId = (proxies.body as { proxies: { id: string }[] })
      .proxies[0].id
    await send('put', admin, `/assemblies/${id}/proxies/${proxyId}/review`)
      .send({ decision: 'APPROVE' })
      .expect(200)

    const ana = await tokenFor(users.ana.email, gamma.id)
    const mine = await send('get', ana, `/assemblies/${id}/mine`).expect(200)
    const qr = (mine.body as { qr: { token: string } }).qr.token

    // Closed until the registration opens.
    expectError(
      await send('post', operator, `${desk}/preview`).send({ token: qr }),
      'Desk.Closed',
    )
    await send('post', admin, `/assemblies/${id}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)

    // Only the desk permission; other condominiums do not see it.
    expectError(
      await send('post', ana, `${desk}/preview`).send({ token: qr }),
      'Auth.NoAutorizado',
    )
    const adminBeta = await tokenFor(users['admin-b'].email, beta.id)
    expectError(
      await send('get', adminBeta, `${desk}/attendees`),
      'Assembly.NotExists',
    )
    expectError(
      await send('post', operator, `${desk}/preview`)
        .send({ token: `${qr.slice(0, -3)}abc` }),
      'Desk.InvalidQr',
    )

    // F3-01: QR -> preview -> register.
    const preview = await send('post', operator, `${desk}/preview`)
      .send({ token: qr })
      .expect(200)
    expect(preview.body as PreviewBody).toMatchObject({
      fullName: 'E2E mesa-ana',
      canRegister: true,
      units: [{ number: gamma.units[0].number, takenBy: null }],
    })
    await send('post', operator, `${desk}/attendees`)
      .send({ token: qr })
      .expect(201)
    expectError(
      await send('post', operator, `${desk}/attendees`).send({ token: qr }),
      'Desk.AlreadyRegistered',
    )

    // F3-02: manual search by unit; the co-owners share unit 2.
    const found = await send('get', operator,
      `${desk}/search?q=${encodeURIComponent(gamma.units[1].number)}`)
      .expect(200)
    const subjects = (found.body as { subject: string }[])
      .map((c) => c.subject)
      .sort()
    expect(subjects).toEqual(
      [`user:${users.bruno.id}`, `user:${users.carla.id}`].sort(),
    )

    // F3-03: two desks at once register Bruno only once.
    const bruno = { subject: `user:${users.bruno.id}` }
    const both = await Promise.all([
      send('post', operator, `${desk}/attendees`).send(bruno),
      send('post', admin, `${desk}/attendees`).send(bruno),
    ])
    expect(both.map((r) => r.status).sort()).toEqual([201, 422])
    const carla = await send('post', operator, `${desk}/preview`)
      .send({ subject: `user:${users.carla.id}` })
      .expect(200)
    expect((carla.body as PreviewBody).canRegister).toBe(false)
    expect((carla.body as PreviewBody).alerts[0]).toContain('ya la registró')
    expectError(
      await send('post', operator, `${desk}/attendees`)
        .send({ subject: `user:${users.carla.id}` }),
      'Desk.NothingToRegister',
    )

    // Darío delegated; the holder comes by document.
    const darioPreview = await send('post', operator, `${desk}/preview`)
      .send({ subject: `user:${users.dario.id}` })
      .expect(200)
    expect((darioPreview.body as PreviewBody).alerts)
      .toContain('Delegó su voto en Marta Ruiz.')
    const holder = await send('get', operator, `${desk}/search?q=80123456`)
      .expect(200)
    expect(holder.body).toEqual([
      expect.objectContaining({ subject: 'doc:80123456' }),
    ])
    const holderPreview = await send('post', operator, `${desk}/preview`)
      .send({ subject: 'doc:80123456' })
      .expect(200)
    expect((holderPreview.body as PreviewBody).units).toEqual([
      expect.objectContaining({ grantorName: 'E2E mesa-dario' }),
    ])
    await send('post', operator, `${desk}/attendees`)
      .send({ subject: 'doc:80123456' })
      .expect(201)

    const list = await send('get', operator, `${desk}/attendees`)
      .expect(200)
    const body = list.body as AttendeesBody
    expect(body.totals).toMatchObject({ attendees: 3, units: 3 })
    expect(body.totals.coefficient).toBeCloseTo(100, 4)
    expect(body.attendees.map((a) => a.method).sort())
      .toEqual(['MANUAL', 'MANUAL', 'QR'])
  })
})
