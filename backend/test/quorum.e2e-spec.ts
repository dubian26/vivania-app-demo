import { NestFastifyApplication } from '@nestjs/platform-fastify'
import { request as httpRequest } from 'node:http'
import type { AddressInfo } from 'node:net'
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

interface QuorumBody {
  status: string
  presentPercent: number
  requiredPercent: number
  reached: boolean
  attendees: number
  units: number
  left: number
  version: string
}

interface PreviewBody {
  canRegister: boolean
  canLeave: boolean
  canReturn: boolean
  registered: { attendeeId: string; leftAt: string | null } | null
  alerts: string[]
}

/** Reads the live stream (F3-12) up to its first event and closes it. */
function firstLiveEvent(port: number, path: string, token: string) {
  return new Promise<{ status: number; type: string; body: string }>(
    (resolve, reject) => {
      const req = httpRequest(
        {
          port,
          path,
          headers: { Authorization: `Bearer ${token}` },
        },
        (res) => {
          res.setEncoding('utf8')
          let body = ''
          res.on('data', (chunk: string) => {
            body += chunk
            if (!body.includes('data:')) return
            resolve({
              status: res.statusCode ?? 0,
              type: String(res.headers['content-type']),
              body,
            })
            req.destroy()
          })
        },
      )
      req.on('error', (error) => {
        if ((error as NodeJS.ErrnoException).code !== 'ECONNRESET') {
          reject(error)
        }
      })
      req.end()
    },
  )
}

/**
 * F3-04/F3-05/F3-12 (D-031): quorum in the room, exits and returns, and
 * the live stream.
 */
describe('Quórum en vivo y salida (e2e)', () => {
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

  const send = (method: 'get' | 'post', token: string, url: string) =>
    request(server())[method](url).set('Authorization', `Bearer ${token}`)

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    // Four units of 25 %: the fourth has no owner.
    condo = await fixtures.condominium('QRM', 4)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla']) {
      users[label] = await fixtures.user(`quorum-${label}`)
    }
    await fixtures.membership(users.admin.id, condo.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(users.operador.id, condo.id, ROLE_DESK_OPERATOR)
    for (const [index, label] of ['ana', 'bruno', 'carla'].entries()) {
      await fixtures.membership(users[label].id, condo.id, ROLE_OWNER)
      await fixtures.owner(users[label].id, condo.units[index].id)
    }
    app = await createApp()
    await app.listen(0)
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('cuenta el quórum, exige superarlo y registra salidas', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-06-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    const desk = `/assemblies/${id}/desk`
    const quorum = async () =>
      (await send('get', operator, `/assemblies/${id}/quorum`).expect(200))
        .body as QuorumBody
    const start = () =>
      send('post', admin, `/assemblies/${id}/transition`).send({
        status: 'IN_PROGRESS',
      })

    await send('post', admin, `/assemblies/${id}/convene`).expect(200)
    await send('post', admin, `/assemblies/${id}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)

    expect(await quorum()).toMatchObject({
      status: 'REGISTRATION',
      presentPercent: 0,
      requiredPercent: 50,
      reached: false,
    })
    expectError(await start(), 'Assembly.NoQuorum')

    const register = (label: string) =>
      send('post', operator, `${desk}/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)
    await register('ana')
    await register('bruno')
    // Exactly half is not quorum: it must be more than half (art. 45).
    const half = await quorum()
    expect(half).toMatchObject({ presentPercent: 50, reached: false })
    expectError(await start(), 'Assembly.NoQuorum')

    await register('carla')
    expect(await quorum()).toMatchObject({
      presentPercent: 75,
      reached: true,
      attendees: 3,
    })

    // Bruno leaves through the desk: his unit leaves the quorum.
    const preview = async (label: string) =>
      (
        await send('post', operator, `${desk}/preview`)
          .send({ subject: `user:${users[label].id}` })
          .expect(200)
      ).body as PreviewBody
    const bruno = await preview('bruno')
    expect(bruno).toMatchObject({ canLeave: true, canReturn: false })
    const brunoId = bruno.registered!.attendeeId
    await send('post', operator, `${desk}/attendees/${brunoId}/leave`)
      .expect(200)
    expectError(
      await send('post', operator, `${desk}/attendees/${brunoId}/leave`),
      'Desk.NotPresent',
    )
    const out = await quorum()
    expect(out).toMatchObject({ presentPercent: 50, reached: false, left: 1 })
    expect(out.version).not.toBe(half.version)
    const left = await preview('bruno')
    expect(left).toMatchObject({ canLeave: false, canReturn: true })
    expect(left.alerts).toContain(
      'Se retiró de la asamblea: su coeficiente no cuenta.',
    )

    await send('post', operator, `${desk}/attendees/${brunoId}/return`)
      .expect(200)
    expect(await quorum()).toMatchObject({ presentPercent: 75, left: 0 })
    await start().expect(200)

    // «Me retiro» from the pass on the phone (D-032).
    const ana = await tokenFor(users.ana.email)
    const mine = await send('get', ana, `/assemblies/${id}/mine`).expect(200)
    const pass = {
      token: (mine.body as { qr: { token: string } }).qr.token,
      deviceKey: 'telefono-de-ana-0001',
    }
    const before = await request(server())
      .post('/attendance/pass')
      .send(pass)
      .expect(200)
    expect(before.body).toMatchObject({ canLeave: true, device: 'THIS' })
    await request(server()).post('/attendance/leave').send(pass).expect(200)
    expectError(
      await request(server()).post('/attendance/leave').send(pass),
      'Desk.NotPresent',
    )
    const after = await request(server())
      .post('/attendance/pass')
      .send(pass)
      .expect(200)
    expect(after.body).toMatchObject({ canLeave: false, state: 'LEFT' })
    expect(await quorum()).toMatchObject({ presentPercent: 50, left: 1 })

    // F3-12: the live stream opens with a «ready» event.
    const port = (server().address() as AddressInfo).port
    const live = await firstLiveEvent(port, `/assemblies/${id}/live`, operator)
    expect(live.status).toBe(200)
    expect(live.type).toContain('text/event-stream')
    expect(live.body).toContain('event: ready')
  })
})
