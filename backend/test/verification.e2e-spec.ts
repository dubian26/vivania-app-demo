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

interface PassBody {
  state: string
  device: string
  verification: { id: string; confirmed: boolean } | null
  canLeave: boolean
}

interface VerificationsBody {
  current: { id: string; number: number; confirmed: number } | null
  history: {
    number: number
    confirmed: number
    result: {
      presentPercent: number
      reached: boolean
      confirmed: number
      absent: number
    }
  }[]
}

/**
 * F3-13/F3-06/F3-07/F3-14 (D-032): the pass bound to one phone, the
 * presence check with the room code, absences and the history.
 */
describe('Verificación de presencia (e2e)', () => {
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
  // The pass needs no session: the signed QR is the credential.
  const pass = (url: string, body: object) =>
    request(server()).post(`/attendance/${url}`).send(body)

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    condo = await fixtures.condominium('VRF', 4)
    for (const label of ['admin', 'operador', 'ana', 'bruno', 'carla']) {
      users[label] = await fixtures.user(`verif-${label}`)
    }
    await fixtures.membership(users.admin.id, condo.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(users.operador.id, condo.id, ROLE_DESK_OPERATOR)
    for (const [index, label] of ['ana', 'bruno', 'carla'].entries()) {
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

  it('ata el pase, verifica con el QR de sala y marca ausentes', async () => {
    const admin = await tokenFor(users.admin.email)
    const operator = await tokenFor(users.operador.email)
    const created = await send('post', admin, '/assemblies')
      .send({
        type: 'ORDINARY',
        date: '2099-07-15',
        time: '19:00',
        location: 'Salón comunal',
      })
      .expect(201)
    const id = (created.body as { id: string }).id
    const base = `/assemblies/${id}`
    await send('post', admin, `${base}/convene`).expect(200)

    const tokens: Record<string, string> = {}
    for (const label of ['ana', 'bruno', 'carla']) {
      const session = await tokenFor(users[label].email)
      const mine = await send('get', session, `${base}/mine`).expect(200)
      tokens[label] = (mine.body as { qr: { token: string } }).qr.token
    }
    const device = (label: string, n = 1) =>
      `device-${label}-${n}-0123456789`
    const status = async (label: string, n = 1) =>
      (
        await pass('pass', {
          token: tokens[label],
          deviceKey: device(label, n),
        }).expect(200)
      ).body as PassBody

    // Before the desk, the pass binds no device.
    expect(await status('ana')).toMatchObject({
      state: 'NOT_REGISTERED',
      device: 'NONE',
    })

    await send('post', admin, `${base}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    for (const label of ['ana', 'bruno', 'carla']) {
      await send('post', operator, `${base}/desk/attendees`)
        .send({ subject: `user:${users[label].id}` })
        .expect(201)
    }
    // F3-13: the first phone keeps the pass; another one is refused.
    expect(await status('ana')).toMatchObject({
      state: 'PRESENT',
      device: 'THIS',
    })
    expect(await status('ana', 2)).toMatchObject({ device: 'OTHER' })
    await status('bruno')
    await status('carla')

    expectError(
      await send('post', admin, `${base}/verifications`),
      'Verification.NotInProgress',
    )
    await send('post', admin, `${base}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)
    await send('post', admin, `${base}/verifications`).expect(201)
    expectError(
      await send('post', admin, `${base}/verifications`),
      'Verification.AlreadyOpen',
    )
    expectError(
      await send('get', operator, `${base}/verifications/current/code`),
      'Auth.NoAutorizado',
    )
    const code = async () =>
      (
        (await send('get', admin, `${base}/verifications/current/code`)
          .expect(200)).body as { code: string }
      ).code

    const confirm = (label: string, value: string, n = 1) =>
      pass('confirm', {
        token: tokens[label],
        deviceKey: device(label, n),
        code: value,
      })
    expectError(await confirm('ana', 'equivocado'), 'Verification.InvalidCode')
    expectError(
      await confirm('ana', await code(), 2),
      'Verification.OtherDevice',
    )
    await confirm('ana', await code()).expect(200)
    expectError(
      await confirm('ana', await code()),
      'Verification.AlreadyConfirmed',
    )
    await confirm('bruno', await code()).expect(200)
    expect((await status('ana')).verification).toMatchObject({
      confirmed: true,
    })

    // Carla did not confirm: closing marks her absent.
    const listed = async () =>
      (await send('get', operator, `${base}/verifications`).expect(200))
        .body as VerificationsBody
    const open = (await listed()).current!
    expect(open.confirmed).toBe(2)
    await send('post', admin, `${base}/verifications/${open.id}/close`)
      .expect(200)
    const history = await listed()
    expect(history.current).toBeNull()
    expect(history.history[0]).toMatchObject({
      number: 1,
      result: { presentPercent: 50, reached: false, confirmed: 2, absent: 1 },
    })
    expect(await status('carla')).toMatchObject({ state: 'ABSENT' })
    const quorum = await send('get', admin, `${base}/quorum`).expect(200)
    expect(quorum.body).toMatchObject({ presentPercent: 50, reached: false })
    const preview = await send('post', operator, `${base}/desk/preview`)
      .send({ subject: `user:${users.carla.id}` })
      .expect(200)
    expect(preview.body).toMatchObject({ canReturn: true, canLeave: false })

    // She counts again when she confirms in the next one.
    await send('post', admin, `${base}/verifications`).expect(201)
    await confirm('carla', await code()).expect(200)
    expect(await status('carla')).toMatchObject({ state: 'PRESENT' })
    const back = await send('get', admin, `${base}/quorum`).expect(200)
    expect(back.body).toMatchObject({ presentPercent: 75 })

    // F3-13: the desk frees Ana's pass for a new phone.
    const anaId = (
      (
        await send('post', operator, `${base}/desk/preview`)
          .send({ subject: `user:${users.ana.id}` })
          .expect(200)
      ).body as { registered: { attendeeId: string; hasDevice: boolean } }
    ).registered
    expect(anaId.hasDevice).toBe(true)
    await send(
      'post',
      operator,
      `${base}/desk/attendees/${anaId.attendeeId}/release-device`,
    ).expect(200)
    expect(await status('ana', 2)).toMatchObject({ device: 'THIS' })

    // F3-05: «Me retiro» from the pass, only on its phone.
    expectError(
      await pass('leave', {
        token: tokens.bruno,
        deviceKey: device('bruno', 9),
      }),
      'Verification.OtherDevice',
    )
    await pass('leave', { token: tokens.bruno, deviceKey: device('bruno') })
      .expect(200)
    expect(await status('bruno')).toMatchObject({
      state: 'LEFT',
      canLeave: false,
    })

    // Suspending ends the open verification.
    await send('post', admin, `${base}/transition`)
      .send({ status: 'SUSPENDED' })
      .expect(200)
    expect((await listed()).current).toBeNull()
  })
})
