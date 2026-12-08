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

const ROLE_MODERATOR = 'a0000000-0000-4000-8000-000000000007'

interface AssemblyBody {
  id: string
  status: string
  type: string
  location: string
  scheduledAt: string
  convenedAt: string | null
}

/**
 * F2-01/F2-02: an assembly is created as a draft, edited while it is a
 * draft and convened; other condominiums and roles without permission
 * cannot touch it.
 */
describe('Asambleas (e2e)', () => {
  let app: NestFastifyApplication
  let pool: Pool
  let fixtures: Fixtures

  let alpha: FixtureCondominium
  let beta: FixtureCondominium
  let adminAlpha: { id: string; email: string }
  let adminBeta: { id: string; email: string }
  let owner: { id: string; email: string }
  let moderator: { id: string; email: string }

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

  function expectError(response: request.Response, code: string) {
    expect(response.status).toBe(422)
    expect(response.body).toMatchObject({ code })
  }

  const send = (
    method: 'get' | 'post' | 'put' | 'delete',
    token: string,
    url: string,
  ) => request(server())[method](url).set('Authorization', `Bearer ${token}`)

  const payload = {
    type: 'ORDINARY',
    date: '2099-03-15',
    time: '19:00',
    location: 'Salón comunal',
  }

  beforeAll(async () => {
    pool = createPool()
    fixtures = new Fixtures(pool)
    alpha = await fixtures.condominium('ASA', 2)
    beta = await fixtures.condominium('ASB', 2)

    adminAlpha = await fixtures.user('asm-admin-a')
    adminBeta = await fixtures.user('asm-admin-b')
    owner = await fixtures.user('asm-owner')
    moderator = await fixtures.user('asm-moderador')
    await fixtures.membership(adminAlpha.id, alpha.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(adminBeta.id, beta.id, ROLE_CONDOMINIUM_ADMIN)
    await fixtures.membership(owner.id, alpha.id, ROLE_OWNER)
    await fixtures.membership(moderator.id, alpha.id, ROLE_MODERATOR)

    app = await createApp()
  })

  afterAll(async () => {
    await app?.close()
    await fixtures?.cleanup()
    await pool?.end()
  })

  it('crea, edita y convoca una asamblea', async () => {
    const token = await tokenFor(adminAlpha.email, alpha.id)

    const created = await send('post', token, '/assemblies')
      .send(payload)
      .expect(201)
    const id = (created.body as { id: string }).id

    const edited = { ...payload, id, type: 'EXTRAORDINARY', time: '18:30' }
    await send('put', token, '/assemblies').send(edited).expect(200)

    const detail = await send('get', token, `/assemblies/${id}`).expect(200)
    const body = detail.body as AssemblyBody
    expect(body).toMatchObject({
      status: 'DRAFT',
      type: 'EXTRAORDINARY',
      location: 'Salón comunal',
    })
    // 18:30 in Colombia (UTC-5).
    expect(body.scheduledAt).toBe('2099-03-15T23:30:00.000Z')

    await send('post', token, `/assemblies/${id}/convene`).expect(200)
    const list = await send('get', token, '/assemblies/search?skip=0&take=10')
      .expect(200)
    const listBody = list.body as { totalRows: number; data: AssemblyBody[] }
    expect(listBody.totalRows).toBe(1)
    expect(listBody.data[0].status).toBe('CONVENED')
    expect(listBody.data[0].convenedAt).not.toBeNull()

    // A convened assembly keeps what was announced.
    const late = await send('put', token, '/assemblies').send(edited)
    expectError(late, 'Assembly.NotDraft')
    const again = await send('post', token, `/assemblies/${id}/convene`)
    expectError(again, 'Assembly.InvalidTransition')
  })

  it('aísla las asambleas entre copropiedades', async () => {
    const tokenAlpha = await tokenFor(adminAlpha.email, alpha.id)
    const tokenBeta = await tokenFor(adminBeta.email, beta.id)
    const created = await send('post', tokenAlpha, '/assemblies')
      .send(payload)
      .expect(201)
    const id = (created.body as { id: string }).id

    const read = await send('get', tokenBeta, `/assemblies/${id}`)
    expectError(read, 'Assembly.NotExists')
    const write = await send('put', tokenBeta, '/assemblies').send({
      ...payload,
      id,
      location: 'Otro lugar',
    })
    expectError(write, 'Assembly.NotExists')
    const convene = await send('post', tokenBeta, `/assemblies/${id}/convene`)
    expectError(convene, 'Assembly.NotExists')

    const row = await pool.query(
      'SELECT "location", "status" FROM "Assemblies" WHERE "id" = $1',
      [id],
    )
    expect(row.rows[0]).toEqual({ location: 'Salón comunal', status: 'DRAFT' })
  })

  it('el moderador consulta y el propietario no gestiona', async () => {
    const tokenModerator = await tokenFor(moderator.email, alpha.id)
    const tokenOwner = await tokenFor(owner.email, alpha.id)

    await send('get', tokenModerator, '/assemblies/search?skip=0&take=10')
      .expect(200)
    const create = await send('post', tokenModerator, '/assemblies')
      .send(payload)
    expectError(create, 'Auth.NoAutorizado')

    const url = '/assemblies/search?skip=0&take=10'
    const list = await send('get', tokenOwner, url)
    expectError(list, 'Auth.NoAutorizado')
  })

  it('rechaza una fecha pasada', async () => {
    const token = await tokenFor(adminAlpha.email, alpha.id)
    const past = { ...payload, date: '2020-01-10' }

    const response = await send('post', token, '/assemblies').send(past)
    expectError(response, 'Assembly.DateInPast')
  })

  describe('orden del día (F2-03, F2-04, F2-05)', () => {
    interface AgendaBody {
      editable: boolean
      qualifiedMajorityPercent: number
      items: {
        id: string
        position: number
        title: string
        vote: { question: string; majority: string } | null
        options: string[]
      }[]
    }

    const agendaOf = async (token: string, id: string) => {
      const res = await send('get', token, `/assemblies/${id}/agenda`)
        .expect(200)
      return res.body as AgendaBody
    }

    it('edita el orden del día hasta que la asamblea termina', async () => {
      const token = await tokenFor(adminAlpha.email, alpha.id)
      const created = await send('post', token, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/agenda`

      const reform = await send('post', token, url)
        .send({
          title: 'Reforma del reglamento',
          vote: { question: '¿Aprueba la reforma?', majority: 'QUALIFIED' },
        })
        .expect(201)
      const reformId = (reform.body as { id: string }).id
      await send('post', token, url).send({ title: 'Varios' }).expect(201)
      await send('post', token, `${url}/usual-items`).expect(201)

      let agenda = await agendaOf(token, id)
      expect(agenda.editable).toBe(true)
      expect(agenda.qualifiedMajorityPercent).toBe(70)
      expect(agenda.items.map((i) => i.title)).toEqual([
        'Verificación del quórum',
        'Lectura y aprobación del orden del día',
        'Elección de presidente y secretario de la asamblea',
        'Elección de la comisión verificadora del acta',
        'Reforma del reglamento',
        'Varios',
      ])
      expect(agenda.items[4].options).toEqual(['YES', 'NO', 'ABSTAIN'])
      const again = await send('post', token, `${url}/usual-items`)
      expectError(again, 'Assembly.UsualItemsPresent')

      // "Varios" before the reform, then drop the quorum item.
      const ids = agenda.items.map((i) => i.id)
      const order = [...ids.slice(0, 4), ids[5], ids[4]]
      await send('put', token, `${url}/order`)
        .send({ itemIds: order })
        .expect(200)
      await send('delete', token, `${url}/${ids[0]}`).expect(200)
      await send('put', token, `${url}/${reformId}`)
        .send({ title: 'Reforma del reglamento', vote: null })
        .expect(200)

      agenda = await agendaOf(token, id)
      expect(agenda.items.map((i) => [i.position, i.title])).toEqual([
        [1, 'Lectura y aprobación del orden del día'],
        [2, 'Elección de presidente y secretario de la asamblea'],
        [3, 'Elección de la comisión verificadora del acta'],
        [4, 'Varios'],
        [5, 'Reforma del reglamento'],
      ])
      expect(agenda.items[4].vote).toBeNull()

      // Convened: the assembly may still adjust it when it opens.
      await send('post', token, `/assemblies/${id}/convene`).expect(200)
      expect((await agendaOf(token, id)).editable).toBe(true)
      await send('post', token, url).send({ title: 'Otro' }).expect(201)

      await pool.query(
        `UPDATE "Assemblies" SET "status" = 'FINISHED' WHERE "id" = $1`,
        [id],
      )
      expect((await agendaOf(token, id)).editable).toBe(false)
      const late = await send('post', token, url).send({ title: 'Tarde' })
      expectError(late, 'Assembly.AgendaLocked')
    })

    it('aísla el orden del día y exige permiso de edición', async () => {
      const tokenAlpha = await tokenFor(adminAlpha.email, alpha.id)
      const tokenBeta = await tokenFor(adminBeta.email, beta.id)
      const tokenModerator = await tokenFor(moderator.email, alpha.id)
      const created = await send('post', tokenAlpha, '/assemblies')
        .send(payload)
        .expect(201)
      const id = (created.body as { id: string }).id
      const url = `/assemblies/${id}/agenda`

      expectError(
        await send('get', tokenBeta, url),
        'Assembly.NotExists',
      )
      expectError(
        await send('post', tokenBeta, url).send({ title: 'Intruso' }),
        'Assembly.NotExists',
      )
      await send('get', tokenModerator, url).expect(200)
      expectError(
        await send('post', tokenModerator, url).send({ title: 'Varios' }),
        'Auth.NoAutorizado',
      )
    })
  })
})
