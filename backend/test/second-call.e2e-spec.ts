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

/**
 * F4-05 (D-043): closing the registration without quorum convenes the
 * second call for the third business day at 8:00 p. m., with the same
 * agenda and roll; it decides with a plural number of owners (art. 41).
 */
describe('Segunda convocatoria (e2e)', () => {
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

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    // Five units of 20 %: two owners alone are 40 %, short of quorum.
    condo = await fixtures.condominium('SEG', 5)
    for (const label of ['admin', 'operador', 'ana', 'bruno']) {
      users[label] = await fixtures.user(`seg-${label}`)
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

  it('convoca la segunda reunión y decide con dos propietarios', async () => {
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
    const firstId = (created.body as { id: string }).id
    const first = `/assemblies/${firstId}`
    await send('post', admin, `${first}/agenda`)
      .send({
        title: 'Presupuesto',
        vote: { question: '¿Aprueba el presupuesto?', majority: 'SIMPLE' },
      })
      .expect(201)
    await send('post', admin, `${first}/convene`).expect(200)
    await send('post', admin, `${first}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    await send('post', operator, `${first}/desk/attendees`)
      .send({ subject: `user:${users.ana.id}` })
      .expect(201)
    const noQuorum = await send('post', admin, `${first}/transition`)
      .send({ status: 'IN_PROGRESS' })
    expect(noQuorum.body).toMatchObject({ code: 'Assembly.NoQuorum' })

    const finished = await send('post', admin, `${first}/transition`)
      .send({ status: 'FINISHED' })
      .expect(200)
    expect((finished.body as { message: string }).message).toMatch(
      /sin quórum\. Segunda convocatoria: .*8:00/,
    )
    const detail = (await send('get', admin, first).expect(200)).body as {
      secondCall: { id: string; scheduledAt: string } | null
    }
    expect(detail.secondCall).not.toBeNull()
    // Tuesday 15 September 2099: Wednesday 16, Thursday 17 and Friday
    // 18 at 8:00 p. m. (the meeting day is later than today).
    expect(detail.secondCall!.scheduledAt).toBe('2099-09-19T01:00:00.000Z')

    const secondId = detail.secondCall!.id
    const second = `/assemblies/${secondId}`
    const copy = (await send('get', admin, second).expect(200)).body as {
      status: string
      secondCallOf: string
    }
    expect(copy).toMatchObject({ status: 'CONVENED', secondCallOf: firstId })
    const agenda = (await send('get', admin, `${second}/agenda`).expect(200))
      .body as { items: unknown[] }
    expect(agenda.items).toEqual([
      expect.objectContaining({
        title: 'Presupuesto',
        vote: expect.objectContaining({ majority: 'SIMPLE' }),
      }),
    ])
    const roll = (await send('get', admin, `${second}/roll`).expect(200))
      .body as { units: unknown[] }
    expect(roll.units).toHaveLength(5)
    // One notice per owner (no mail server in the tests: FAILED).
    const notices = (await send('get', admin, `${second}/notices`)
      .expect(200)).body as { notices: unknown[] }
    expect(notices.notices).toHaveLength(2)

    // Only one second call per meeting.
    const again = (await send('get', admin, first).expect(200)).body as {
      secondCall: { id: string }
    }
    expect(again.secondCall.id).toBe(secondId)

    await send('post', admin, `${second}/transition`)
      .send({ status: 'REGISTRATION' })
      .expect(200)
    await send('post', operator, `${second}/desk/attendees`)
      .send({ subject: `user:${users.ana.id}` })
      .expect(201)
    const alone = await send('post', admin, `${second}/transition`)
      .send({ status: 'IN_PROGRESS' })
    expect(alone.body).toMatchObject({ code: 'Assembly.NoQuorum' })
    expect((alone.body as { message: string }).message).toMatch(
      /al menos 2/,
    )
    await send('post', operator, `${second}/desk/attendees`)
      .send({ subject: `user:${users.bruno.id}` })
      .expect(201)
    // 40 % of the coefficients is enough in a second call.
    await send('post', admin, `${second}/transition`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200)
    const quorum = (await send('get', admin, `${second}/quorum`)
      .expect(200)).body as Record<string, unknown>
    expect(quorum).toMatchObject({
      reached: true,
      secondCall: true,
      owners: 2,
      presentPercent: 40,
    })
  })
})
